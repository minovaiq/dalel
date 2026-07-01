async function sendNotificationToAllUsers(title, body, type = null, targetId = null, targetType = null) {
    try {
        const cleanType = (type || "").toString().trim();
        const cleanTargetId = (targetId || "").toString().trim();
        const cleanTargetType = (targetType || cleanType)
            .toString()
            .trim()
            .replace(/_update$/i, "")
            .replace(/_new$/i, "")
            .replace(/_added$/i, "");

        const notificationPayload = {
            title: title,
            body: body,
            sent_count: 0
        };

        if (cleanType) notificationPayload.type = cleanType;
        if (cleanTargetType) notificationPayload.target_type = cleanTargetType;
        if (cleanTargetId) notificationPayload.target_id = cleanTargetId;

        const { error: insertError } = await supabaseClient
            .from("notifications")
            .insert(notificationPayload);

        if (insertError) {
            console.error("Notification DB Insert Error:", insertError);
        }

        const { data, error } = await supabaseClient.functions.invoke(
            "send-notification",
            {
                body: {
                    title: title,
                    body: body,
                    type: cleanType || null,
                    target_type: cleanTargetType || null,
                    target_id: cleanTargetId || null
                }
            }
        );

        if (error) {
            console.error("Notification Function Error:", error);
            alert("تم الحفظ داخل التطبيق، لكن فشل إرسال Push Notification. افتح Console لمعرفة الخطأ.");
            return false;
        }

        console.log("Notification Function Response:", data);
        return true;

    } catch (e) {
        console.error("Notification Exception:", e);
        alert("فشل إرسال الإشعار: " + e.message);
        return false;
    }
}
