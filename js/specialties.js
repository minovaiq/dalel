let editingSpecialtyId = null;
let currentSpecialtyIconUrl = null;

function escapeHtml(value) {
    return String(value ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

function statusBadge(isActive) {
    return isActive
        ? `<span style="display:inline-flex;align-items:center;gap:6px;padding:6px 10px;border-radius:999px;background:#e8f5e9;color:#166534;font-weight:800;font-size:12px;">● نشط</span>`
        : `<span style="display:inline-flex;align-items:center;gap:6px;padding:6px 10px;border-radius:999px;background:#fee2e2;color:#991b1b;font-weight:800;font-size:12px;">● متوقف</span>`;
}

async function loadSpecialties() {
    const { data, error } = await supabaseClient
        .from("specialties")
        .select("*")
        .order("sort_order", { ascending: true });

    if (error) {
        alert("خطأ تحميل التخصصات: " + error.message);
        return;
    }

    const table = document.getElementById("specialtiesTable");
    if (!table) return;

    table.innerHTML = "";

    (data || []).forEach(item => {
        const isActive = item.is_active !== false;
        const nextStatus = !isActive;
        const toggleText = isActive ? "إيقاف" : "تنشيط";
        const toggleColor = isActive ? "#dc2626" : "#16a34a";

        table.innerHTML += `
            <tr>
                <td>
                    ${
                        item.icon_url
                            ? `<img src="${escapeHtml(item.icon_url)}" style="width:42px;height:42px;border-radius:12px;object-fit:cover;">`
                            : "لا توجد"
                    }
                </td>
                <td>${escapeHtml(item.name || "")}</td>
                <td>${statusBadge(isActive)}</td>
                <td class="pro-tools">
                    <button class="pro-mini-btn" onclick="editSpecialty('${item.id}')">تعديل</button>
                    <button class="pro-mini-btn" style="background:${toggleColor};color:#fff;" onclick="toggleSpecialtyStatus('${item.id}', ${nextStatus})">${toggleText}</button>
                    <button class="pro-mini-btn" onclick="deleteSpecialty('${item.id}')">حذف</button>
                </td>
            </tr>
        `;
    });
}

async function uploadSpecialtyIcon(file) {
    const fileExt = file.name.split(".").pop();
    const fileName = `${Date.now()}_${Math.random().toString(36).substring(2)}.${fileExt}`;

    const { error } = await supabaseClient.storage
        .from("specialties")
        .upload(fileName, file);

    if (error) throw error;

    const { data } = supabaseClient.storage
        .from("specialties")
        .getPublicUrl(fileName);

    return data.publicUrl;
}

async function addSpecialty() {
    try {
        const input = document.getElementById("specialtyName");

        if (!input) {
            alert("خطأ: لم يتم العثور على input باسم specialtyName");
            return;
        }

        const name = input.value.trim();

        if (!name) {
            alert("يرجى إدخال اسم التخصص");
            return;
        }

        const iconFile = document.getElementById("specialtyIcon")?.files?.[0];
        let iconUrl = currentSpecialtyIconUrl;

        if (iconFile) {
            iconUrl = await uploadSpecialtyIcon(iconFile);
        }

        const specialty = {
            name: name,
            icon_url: iconUrl,
            sort_order: 0,
            is_active: true
        };

        const query = editingSpecialtyId
            ? supabaseClient.from("specialties")
                .update({
                    name: specialty.name,
                    icon_url: specialty.icon_url,
                    sort_order: specialty.sort_order
                })
                .eq("id", editingSpecialtyId)
            : supabaseClient.from("specialties").insert(specialty);

        const { error } = await query;

        if (error) {
            alert("خطأ حفظ التخصص: " + error.message);
            return;
        }

        alert(editingSpecialtyId ? "تم تعديل التخصص بنجاح" : "تمت إضافة التخصص بنجاح");

        resetSpecialtyForm();
        loadSpecialties();

    } catch (e) {
        alert("خطأ: " + e.message);
    }
}

async function editSpecialty(id) {
    const { data, error } = await supabaseClient
        .from("specialties")
        .select("*")
        .eq("id", id)
        .single();

    if (error) {
        alert("خطأ جلب بيانات التخصص: " + error.message);
        return;
    }

    editingSpecialtyId = id;
    currentSpecialtyIconUrl = data.icon_url || null;

    document.getElementById("specialtyName").value = data.name || "";

    const btn = document.querySelector("button[onclick='addSpecialty()']");
    if (btn) btn.innerText = "حفظ التعديل";

    window.scrollTo({ top: 0, behavior: "smooth" });
}

function resetSpecialtyForm() {
    editingSpecialtyId = null;
    currentSpecialtyIconUrl = null;

    const name = document.getElementById("specialtyName");
    if (name) name.value = "";

    const icon = document.getElementById("specialtyIcon");
    if (icon) icon.value = "";

    const btn = document.querySelector("button[onclick='addSpecialty()']");
    if (btn) btn.innerText = "إضافة";
}

async function toggleSpecialtyStatus(id, isActive) {
    const action = isActive ? "تنشيط" : "إيقاف";

    if (!confirm(`هل تريد ${action} هذا التخصص؟`)) return;

    const { error } = await supabaseClient
        .from("specialties")
        .update({ is_active: isActive })
        .eq("id", id);

    if (error) {
        alert(`خطأ ${action} التخصص: ` + error.message);
        return;
    }

    loadSpecialties();
}

async function deleteSpecialty(id) {
    if (!confirm("هل تريد حذف التخصص؟")) return;

    const { error } = await supabaseClient
        .from("specialties")
        .delete()
        .eq("id", id);

    if (error) {
        alert("خطأ حذف التخصص: " + error.message);
        return;
    }

    loadSpecialties();
}

loadSpecialties();