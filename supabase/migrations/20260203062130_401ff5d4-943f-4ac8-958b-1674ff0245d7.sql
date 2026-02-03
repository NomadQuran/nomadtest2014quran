-- Create trigger to automatically create profile when a new user signs up
-- This will extract the username from user metadata and save it to the profiles table
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();