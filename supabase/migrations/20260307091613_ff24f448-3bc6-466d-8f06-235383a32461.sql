
-- Create admin role enum
CREATE TYPE public.app_role AS ENUM ('admin', 'moderator', 'user');

-- Create user_roles table
CREATE TABLE public.user_roles (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    role app_role NOT NULL,
    UNIQUE (user_id, role)
);

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Security definer function for role checks
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

-- Only admins can view roles
CREATE POLICY "Admins can view all roles"
ON public.user_roles FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR user_id = auth.uid());

-- Only admins can manage roles
CREATE POLICY "Admins can manage roles"
ON public.user_roles FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Create flagged_users table
CREATE TABLE public.flagged_users (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL,
    username text,
    reason text NOT NULL,
    details jsonb DEFAULT '{}'::jsonb,
    status text NOT NULL DEFAULT 'flagged', -- flagged, banned, cleared
    reviewed_by uuid,
    reviewed_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.flagged_users ENABLE ROW LEVEL SECURITY;

-- Only admins can view/manage flagged users
CREATE POLICY "Admins can view flagged users"
ON public.flagged_users FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update flagged users"
ON public.flagged_users FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "System can insert flagged users"
ON public.flagged_users FOR INSERT
TO authenticated
WITH CHECK (true);

-- Create banned_users table for quick lookup
CREATE TABLE public.banned_users (
    user_id uuid PRIMARY KEY,
    banned_at timestamptz NOT NULL DEFAULT now(),
    reason text
);

ALTER TABLE public.banned_users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can check ban status"
ON public.banned_users FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Admins can manage bans"
ON public.banned_users FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Allow system inserts for auto-ban
CREATE POLICY "System can insert bans"
ON public.banned_users FOR INSERT
TO authenticated
WITH CHECK (true);
