import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // Verify the caller is an admin
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing authorization" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

    // Create client with the user's JWT to verify identity
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user: caller },
    } = await userClient.auth.getUser();
    if (!caller) {
      return new Response(JSON.stringify({ error: "Invalid token" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Check admin role
    const adminClient = createClient(supabaseUrl, supabaseServiceKey);
    const { data: roleData } = await adminClient
      .from("user_roles")
      .select("role")
      .eq("user_id", caller.id)
      .eq("role", "admin")
      .maybeSingle();

    if (!roleData) {
      return new Response(JSON.stringify({ error: "Not an admin" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json();
    const { action, target_user_id } = body;

    if (!action || !target_user_id) {
      return new Response(
        JSON.stringify({ error: "Missing action or target_user_id" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // LIST USERS
    if (action === "list_users") {
      const { page = 1, per_page = 50, search } = body;

      // Fetch from profiles since we can't easily paginate auth.users
      let query = adminClient
        .from("profiles")
        .select("id, username, avatar_url, xp, level, streak, created_at", {
          count: "exact",
        })
        .order("created_at", { ascending: false })
        .range((page - 1) * per_page, page * per_page - 1);

      if (search) {
        query = query.ilike("username", `%${search}%`);
      }

      const { data: profiles, count, error } = await query;
      if (error) throw error;

      // Get emails from auth for these users
      const userIds = profiles?.map((p) => p.id) || [];
      const emailMap: Record<string, string> = {};
      for (const uid of userIds) {
        const {
          data: { user: authUser },
        } = await adminClient.auth.admin.getUserById(uid);
        if (authUser?.email) emailMap[uid] = authUser.email;
      }

      const enriched = (profiles || []).map((p) => ({
        ...p,
        email: emailMap[p.id] || null,
      }));

      return new Response(
        JSON.stringify({ users: enriched, total: count }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // DELETE USER
    if (action === "delete_user") {
      // Delete from auth (cascades to profiles via trigger)
      const { error } = await adminClient.auth.admin.deleteUser(target_user_id);
      if (error) throw error;

      // Clean up related data
      await adminClient.from("weekly_xp").delete().eq("user_id", target_user_id);
      await adminClient.from("user_learning_data").delete().eq("user_id", target_user_id);
      await adminClient.from("memorization_progress").delete().eq("user_id", target_user_id);
      await adminClient.from("activity_feed").delete().eq("user_id", target_user_id);
      await adminClient.from("banned_users").delete().eq("user_id", target_user_id);
      await adminClient.from("flagged_users").delete().eq("user_id", target_user_id);

      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // RESET PASSWORD
    if (action === "reset_password") {
      // Get user email
      const {
        data: { user: targetUser },
      } = await adminClient.auth.admin.getUserById(target_user_id);
      if (!targetUser?.email) {
        return new Response(
          JSON.stringify({ error: "User has no email" }),
          {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }

      // Generate password reset link
      const { data, error } = await adminClient.auth.admin.generateLink({
        type: "recovery",
        email: targetUser.email,
      });
      if (error) throw error;

      return new Response(
        JSON.stringify({
          success: true,
          message: `Password reset initiated for ${targetUser.email}`,
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // UPDATE USERNAME
    if (action === "update_username") {
      const { new_username } = body;
      if (!new_username || new_username.length < 3) {
        return new Response(
          JSON.stringify({ error: "Username must be at least 3 characters" }),
          {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }

      // Admin bypass: update directly, skip username change limit
      const { error } = await adminClient
        .from("profiles")
        .update({ username: new_username })
        .eq("id", target_user_id);
      if (error) throw error;

      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // UPDATE AVATAR
    if (action === "update_avatar") {
      const { avatar_url } = body;
      const { error } = await adminClient
        .from("profiles")
        .update({ avatar_url })
        .eq("id", target_user_id);
      if (error) throw error;

      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Unknown action" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
