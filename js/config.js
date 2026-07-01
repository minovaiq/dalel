const SUPABASE_URL =
"https://wdehbwlxsrqynttbbsqj.supabase.co";

const SUPABASE_ANON_KEY =
"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndkZWhid2x4c3JxeW50dGJic3FqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE3NTgzODAsImV4cCI6MjA5NzMzNDM4MH0.vEKD-2NDs3Hlbe8MJARSL1uFXFxp9s6ZQBuOCKkx7PQ";

const supabaseClient =
supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
);