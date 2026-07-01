async function login() {
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (error) { alert(error.message); return; }

    const userId = data && data.user ? data.user.id : null;
    const { data: admin, error: adminError } = await supabaseClient
        .from("admin_users")
        .select("id,is_active")
        .eq("id", userId)
        .maybeSingle();

    if (adminError || !admin || admin.is_active === false) {
        await supabaseClient.auth.signOut();
        alert("ممنوع الدخول: هذا الحساب ليس أدمن أو غير مفعل.");
        return;
    }

    window.location.href = "index.html";
}
