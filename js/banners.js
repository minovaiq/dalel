let editingBannerId = null;
let currentBannerImageUrl = null;

const BANNER_TARGETS = {
    none: { label: "بدون تحويل", table: null, title: null, subtitle: null },
    doctor: { label: "طبيب", table: "doctors", title: "full_name", subtitle: "specialty" },
    pharmacy: { label: "صيدلية", table: "pharmacies", title: "name", subtitle: "city" },
    school: { label: "مدرسة", table: "schools", title: "name", subtitle: "city" },
    hospital: { label: "مستشفى", table: "hospitals", title: "name", subtitle: "type" },
    laboratory: { label: "مختبر", table: "laboratories", title: "name", subtitle: "city" },
    clinic: { label: "عيادة", table: "clinics", title: "name", subtitle: "specialty" },
    restaurant: { label: "مطعم", table: "restaurants", title: "name", subtitle: "cuisine" },
    cafe: { label: "كافيه", table: "cafes", title: "name", subtitle: "city" },
    shop: { label: "متجر", table: "shops", title: "name", subtitle: "category" },
    hotel: { label: "فندق", table: "hotels", title: "name", subtitle: "city" },
    fuel_station: { label: "محطة وقود", table: "fuel_stations", title: "name", subtitle: "city" },
    company: { label: "شركة", table: "companies", title: "name", subtitle: "category" },
    job: { label: "وظيفة", table: "jobs", title: "title", subtitle: "company" },
    real_estate: { label: "عقار", table: "real_estate", title: "title", subtitle: "property_type" },
    government_department: { label: "دائرة حكومية", table: "government_departments", title: "name", subtitle: "city" },
    offer: { label: "عرض", table: "offers", title: "title", subtitle: "subtitle" },
    news: { label: "خبر", table: "news", title: "title", subtitle: "category" }
};

function escapeHtml(value) {
    return String(value ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

function getTargetLabel(type, id) {
    if (!type || type === "none") return "بدون تحويل";
    const meta = BANNER_TARGETS[type];
    return `${meta?.label || type}${id ? " • محدد" : " • غير محدد"}`;
}

function initBannerTargetTypes() {
    const targetTypeSelect = document.getElementById("targetType");
    if (!targetTypeSelect) return;

    targetTypeSelect.innerHTML = Object.entries(BANNER_TARGETS)
        .map(([value, meta]) => `<option value="${value}">${meta.label}</option>`)
        .join("");

    targetTypeSelect.addEventListener("change", () => {
        loadTargetItems(targetTypeSelect.value, null);
    });
}

async function loadTargetItems(targetType, selectedId = null) {
    const targetItemSelect = document.getElementById("targetId");
    if (!targetItemSelect) return;

    const meta = BANNER_TARGETS[targetType];

    targetItemSelect.innerHTML = `<option value="">اختر العنصر</option>`;
    targetItemSelect.disabled = true;

    if (!meta || !meta.table) {
        targetItemSelect.innerHTML = `<option value="">لا يوجد تحويل</option>`;
        return;
    }

    targetItemSelect.innerHTML = `<option value="">جاري تحميل العناصر...</option>`;

    try {
        const selectColumns = ["id", meta.title, meta.subtitle, "is_active"]
            .filter(Boolean)
            .filter((v, i, arr) => arr.indexOf(v) === i)
            .join(",");

        let query = supabaseClient
            .from(meta.table)
            .select(selectColumns)
            .order(meta.title, { ascending: true });

        const { data, error } = await query;

        if (error) throw error;

        const activeItems = (data || []).filter(item => item.is_active !== false);

        if (activeItems.length === 0) {
            targetItemSelect.innerHTML = `<option value="">لا توجد عناصر مضافة</option>`;
            targetItemSelect.disabled = true;
            return;
        }

        targetItemSelect.innerHTML = `<option value="">اختر ${meta.label}</option>` + activeItems.map(item => {
            const title = item[meta.title] || "بدون اسم";
            const subtitle = meta.subtitle ? item[meta.subtitle] : "";
            const label = subtitle ? `${title} - ${subtitle}` : title;
            return `<option value="${escapeHtml(item.id)}">${escapeHtml(label)}</option>`;
        }).join("");

        targetItemSelect.disabled = false;

        if (selectedId) {
            targetItemSelect.value = selectedId;
        }
    } catch (e) {
        targetItemSelect.innerHTML = `<option value="">فشل تحميل العناصر</option>`;
        targetItemSelect.disabled = true;
        alert("خطأ تحميل عناصر الوجهة: " + e.message);
    }
}

async function loadBanners() {
    const { data, error } = await supabaseClient
        .from("banners")
        .select("*")
        .order("created_at", { ascending: false });

    if (error) {
        alert("خطأ تحميل البنرات: " + error.message);
        return;
    }

    const table = document.getElementById("bannersTable");
    table.innerHTML = "";

    data.forEach(item => {
        table.innerHTML += `
            <tr>
                <td>
                    ${
                        item.image_url
                            ? `<img src="${escapeHtml(item.image_url)}" style="width:80px;height:45px;border-radius:8px;object-fit:cover;">`
                            : "لا توجد"
                    }
                </td>
                <td>${escapeHtml(item.title || "")}</td>
                <td>${escapeHtml(item.subtitle || "")}</td>
                <td>${escapeHtml(getTargetLabel(item.target_type, item.target_id))}</td>
                <td class="pro-tools">
                    <button class="pro-mini-btn" onclick="editBanner('${item.id}')">تعديل</button>
                    <button class="pro-mini-btn" onclick="deleteBanner('${item.id}')">حذف</button>
                </td>
            </tr>
        `;
    });
}

async function uploadBannerImage(file) {
    const fileExt = file.name.split(".").pop();
    const fileName =
        `${Date.now()}_${Math.random().toString(36).substring(2)}.${fileExt}`;

    const { error } = await supabaseClient
        .storage
        .from("banners")
        .upload(fileName, file);

    if (error) {
        throw error;
    }

    const { data } = supabaseClient
        .storage
        .from("banners")
        .getPublicUrl(fileName);

    return data.publicUrl;
}

async function addBanner() {
    try {
        const title = document.getElementById("title").value.trim();
        const subtitle = document.getElementById("subtitle").value.trim();
        const buttonText = document.getElementById("buttonText").value.trim();
        const imageFile = document.getElementById("bannerImage").files[0];
        const targetTypeRaw = document.getElementById("targetType")?.value || "none";
        const targetIdRaw = document.getElementById("targetId")?.value || "";
        const targetType = targetTypeRaw === "none" ? null : targetTypeRaw;
        const targetId = targetType ? targetIdRaw : null;

        if (!title) {
            alert("يرجى إدخال عنوان البنر");
            return;
        }

        if (!imageFile && !currentBannerImageUrl) {
            alert("يرجى اختيار صورة البنر");
            return;
        }

        if (targetType && !targetId) {
            alert("يرجى اختيار العنصر الذي يفتحه البنر");
            return;
        }

        let imageUrl = currentBannerImageUrl;
        if (imageFile) {
            imageUrl = await uploadBannerImage(imageFile);
        }

        const banner = {
            title: title,
            subtitle: subtitle,
            button_text: buttonText,
            image_url: imageUrl,
            target_type: targetType,
            target_id: targetId,
            is_active: true,
            sort_order: 0
        };

        const query = editingBannerId
            ? supabaseClient.from("banners").update(banner).eq("id", editingBannerId)
            : supabaseClient.from("banners").insert(banner);

        const { error } = await query;

        if (error) {
            alert("خطأ حفظ البنر: " + error.message);
            return;
        }

        alert(editingBannerId ? "تم تعديل البنر" : "تمت إضافة البنر");
        resetBannerForm();
        loadBanners();

    } catch (e) {
        alert("خطأ: " + e.message);
    }
}

async function editBanner(id) {
    const { data, error } = await supabaseClient
        .from("banners")
        .select("*")
        .eq("id", id)
        .single();

    if (error) {
        alert("خطأ جلب بيانات البنر: " + error.message);
        return;
    }

    editingBannerId = id;
    currentBannerImageUrl = data.image_url || null;

    document.getElementById("title").value = data.title || "";
    document.getElementById("subtitle").value = data.subtitle || "";
    document.getElementById("buttonText").value = data.button_text || "";

    const targetTypeSelect = document.getElementById("targetType");
    if (targetTypeSelect) {
        targetTypeSelect.value = data.target_type || "none";
        await loadTargetItems(targetTypeSelect.value, data.target_id || null);
    }

    const btn = document.querySelector("button[onclick='addBanner()']");
    if (btn) btn.innerText = "حفظ التعديل";

    window.scrollTo({ top: 0, behavior: "smooth" });
}

function resetBannerForm() {
    editingBannerId = null;
    currentBannerImageUrl = null;
    document.getElementById("title").value = "";
    document.getElementById("subtitle").value = "";
    document.getElementById("buttonText").value = "";
    document.getElementById("bannerImage").value = "";

    const targetTypeSelect = document.getElementById("targetType");
    const targetItemSelect = document.getElementById("targetId");
    if (targetTypeSelect) targetTypeSelect.value = "none";
    if (targetItemSelect) {
        targetItemSelect.innerHTML = `<option value="">لا يوجد تحويل</option>`;
        targetItemSelect.disabled = true;
    }

    const btn = document.querySelector("button[onclick='addBanner()']");
    if (btn) btn.innerText = "إضافة بنر";
}

async function deleteBanner(id) {
    if (!confirm("هل تريد حذف البنر؟")) return;

    const { error } = await supabaseClient
        .from("banners")
        .delete()
        .eq("id", id);

    if (error) {
        alert("خطأ الحذف: " + error.message);
        return;
    }

    loadBanners();
}

initBannerTargetTypes();
resetBannerForm();
loadBanners();
