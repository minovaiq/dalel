let deleteRequestsCache = [];

function getDeleteRequestsMsg() {
    return document.getElementById("deleteRequestsMsg");
}

function setDeleteRequestsMsg(message, isError = false) {
    const el = getDeleteRequestsMsg();
    if (!el) return;
    el.innerText = message || "";
    el.style.color = isError ? "#d32f2f" : "#64748b";
}

function getDeleteAdminToken() {
    let token = localStorage.getItem("daleldr_delete_admin_token");

    if (!token) {
        token = prompt("أدخل رمز الأدمن الخاص بطلبات حذف الحساب");
        if (token && token.trim()) {
            token = token.trim();
            localStorage.setItem("daleldr_delete_admin_token", token);
        }
    }

    return token;
}

function clearDeleteAdminToken() {
    localStorage.removeItem("daleldr_delete_admin_token");
    setDeleteRequestsMsg("تم حذف رمز الأدمن من هذا المتصفح، سيتم طلبه مرة أخرى عند التحديث.");
}

async function callDeleteUserFunction(payload) {
    const token = getDeleteAdminToken();

    if (!token) {
        throw new Error("لم يتم إدخال رمز الأدمن");
    }

    const response = await fetch(`${SUPABASE_URL}/functions/v1/delete-user`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
            "x-admin-token": token
        },
        body: JSON.stringify(payload)
    });

    const result = await response.json().catch(() => ({}));

    if (!response.ok || result.success === false) {
        throw new Error(result.error || "فشل تنفيذ العملية");
    }

    return result;
}

function formatDeleteDate(value) {
    if (!value) return "-";
    try {
        return new Date(value).toLocaleString("ar-IQ");
    } catch (e) {
        return value;
    }
}

function getStatusLabel(status) {
    switch ((status || "pending").toLowerCase()) {
        case "approved":
            return "تمت الموافقة";
        case "rejected":
            return "مرفوض";
        case "pending":
        default:
            return "قيد المراجعة";
    }
}

function renderDeleteRequests() {
    const tbody = document.getElementById("deleteRequestsTable");
    const search = (document.getElementById("deleteSearch")?.value || "").trim().toLowerCase();
    const statusFilter = document.getElementById("deleteStatusFilter")?.value || "all";

    if (!tbody) return;

    const filtered = deleteRequestsCache.filter(item => {
        const status = (item.status || "pending").toLowerCase();
        const text = `${item.full_name || ""} ${item.email || ""} ${item.phone || ""}`.toLowerCase();

        const statusOk = statusFilter === "all" || status === statusFilter;
        const searchOk = !search || text.includes(search);

        return statusOk && searchOk;
    });

    if (filtered.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="6" style="text-align:center;color:#64748b;padding:18px;">
                    لا توجد طلبات حذف حساب مطابقة
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = filtered.map(item => {
        const status = (item.status || "pending").toLowerCase();
        const disabled = status !== "pending" ? "disabled" : "";

        return `
            <tr>
                <td>${item.full_name || "-"}</td>
                <td>${item.email || "-"}</td>
                <td>${item.phone || "-"}</td>
                <td>${formatDeleteDate(item.requested_at)}</td>
                <td>${getStatusLabel(status)}</td>
                <td>
                    <button ${disabled} onclick="approveDeleteRequest('${item.id}', '${item.user_id}')">
                        موافقة
                    </button>
                    <button ${disabled} style="background:#d32f2f;" onclick="rejectDeleteRequest('${item.id}')">
                        رفض
                    </button>
                </td>
            </tr>
        `;
    }).join("");
}

async function loadDeleteRequests() {
    try {
        setDeleteRequestsMsg("جاري تحميل طلبات الحذف...");

        const result = await callDeleteUserFunction({ action: "list" });
        deleteRequestsCache = result.data || [];

        renderDeleteRequests();
        setDeleteRequestsMsg(`تم تحميل ${deleteRequestsCache.length} طلب.`);
    } catch (error) {
        setDeleteRequestsMsg(error.message || "فشل تحميل طلبات الحذف", true);
    }
}

async function rejectDeleteRequest(requestId) {
    if (!confirm("هل تريد رفض طلب حذف الحساب؟")) return;

    try {
        setDeleteRequestsMsg("جاري رفض الطلب...");

        await callDeleteUserFunction({
            action: "reject",
            requestId
        });

        await loadDeleteRequests();
        alert("تم رفض الطلب");
    } catch (error) {
        alert(error.message || "فشل رفض الطلب");
        setDeleteRequestsMsg(error.message || "فشل رفض الطلب", true);
    }
}

async function approveDeleteRequest(requestId, userId) {
    const ok = confirm(
        "سيتم حذف حساب المستخدم نهائياً من Auth وحذف بياناته المرتبطة. هل أنت متأكد؟"
    );

    if (!ok) return;

    try {
        setDeleteRequestsMsg("جاري حذف الحساب نهائياً...");

        await callDeleteUserFunction({
            action: "approve",
            requestId,
            userId
        });

        await loadDeleteRequests();
        alert("تم حذف الحساب نهائياً والموافقة على الطلب");
    } catch (error) {
        alert(error.message || "فشل حذف الحساب");
        setDeleteRequestsMsg(error.message || "فشل حذف الحساب", true);
    }
}

loadDeleteRequests();
