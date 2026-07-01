async function loadNotifications() {
    const { data, error } = await supabaseClient
        .from("notifications")
        .select("*")
        .order("created_at", { ascending: false });

    if (error) {
        alert("خطأ تحميل الإشعارات: " + error.message);
        return;
    }

    const table = document.getElementById("notificationsTable");
    table.innerHTML = "";

    data.forEach(item => {
        table.innerHTML += `
            <tr>
                <td>${item.title || ""}</td>
                <td>${item.body || ""}</td>
                <td>${item.created_at || ""}</td>
            </tr>
        `;
    });
}

async function sendNotification() {
    const title = document.getElementById("title").value.trim();
    const body = document.getElementById("body").value.trim();

    if (!title || !body) {
        alert("يرجى إدخال عنوان ونص الإشعار");
        return;
    }

    const ok = await sendNotificationToAllUsers(title, body);

    if (ok) {
        alert("تم إرسال الإشعار");
        document.getElementById("title").value = "";
        document.getElementById("body").value = "";
        loadNotifications();
    }
}

loadNotifications();
