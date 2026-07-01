let editingLaboratoryId = null;
let currentLaboratoryImageUrl = null;

function openLaboratoryModal() {
    document.getElementById("laboratoryModal")?.classList.add("show");
    document.body.style.overflow = "hidden";
    document.getElementById("laboratoryModalTitle").innerText = editingLaboratoryId ? "تعديل مختبر" : "إضافة مختبر";
}

function closeLaboratoryModal() {
    document.getElementById("laboratoryModal")?.classList.remove("show");
    document.body.style.overflow = "";
    resetLaboratoryForm();
}

function getValue(id) {
    const el = document.getElementById(id);
    return el ? String(el.value || "").trim() : "";
}

function setValue(id, value) {
    const el = document.getElementById(id);
    if (el) el.value = value ?? "";
}

function getChecked(id) {
    const el = document.getElementById(id);
    return !!el?.checked;
}

function setChecked(id, value) {
    const el = document.getElementById(id);
    if (el) el.checked = !!value;
}

function toNumberOrNull(value) {
    const raw = String(value ?? "").trim().replace(",", ".");
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
}

function hasValidLocation(lat, lng) {
    return Number.isFinite(Number(lat)) && Number.isFinite(Number(lng)) && Number(lat) !== 0 && Number(lng) !== 0;
}


function escapeHtml(value) {
    return String(value ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

function normalizeTimeDisplay(value) {
    const raw = String(value || "").trim().slice(0, 5);
    const match = raw.match(/^(\d{1,2}):(\d{2})$/);
    if (!match) return raw;
    let hour = Number(match[1]);
    const minute = match[2];
    const suffix = hour >= 12 ? "م" : "ص";
    hour = hour % 12;
    if (hour === 0) hour = 12;
    return `${hour}:${minute} ${suffix}`;
}

function compactWorkingText(item) {
    const days = String(item.working_days || "").trim();
    const start = String(item.start_time || "").trim().slice(0, 5);
    const end = String(item.end_time || "").trim().slice(0, 5);
    const hours = String(item.working_hours || "").trim();
    let schedule = item.working_schedule || item.weekly_schedule || null;

    if (typeof schedule === "string") {
        try { schedule = JSON.parse(schedule); } catch (_) { schedule = null; }
    }

    if (Array.isArray(schedule)) {
        const active = schedule.filter(x => x && x.enabled !== false && (x.from || x.to));
        if (active.length) {
            const ranges = active.map(x => `${String(x.from || "").slice(0,5)}-${String(x.to || "").slice(0,5)}`);
            const unique = [...new Set(ranges)];
            if (unique.length === 1) {
                const [f, t] = unique[0].split("-");
                const range = `${normalizeTimeDisplay(f)} - ${normalizeTimeDisplay(t)}`;
                if (active.length >= 6) return `كل يوم: ${range}`;
                const names = active.map(x => x.day).filter(Boolean);
                if (names.length >= 2) return `${names[0]} - ${names[names.length - 1]}: ${range}`;
                if (names.length === 1) return `${names[0]}: ${range}`;
                return range;
            }
            return `${active.length} أيام دوام مختلفة`;
        }
    }

    if (hours) {
        if (hours.includes("24") || hours.includes("٢٤") || hours.includes("طوال اليوم")) return "طوال اليوم";
        const matches = [...hours.matchAll(/(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/g)];
        if (matches.length) {
            const ranges = matches.map(m => `${m[1]}-${m[2]}`);
            const unique = [...new Set(ranges)];
            if (unique.length === 1) {
                const [f, t] = unique[0].split("-");
                const range = `${normalizeTimeDisplay(f)} - ${normalizeTimeDisplay(t)}`;
                if (matches.length >= 3 || /كل\s*يوم|يومي|السبت|الأحد|الاحد|الاثنين|الثلاثاء|الأربعاء|الاربعاء|الخميس|الجمعة|الجمعه/.test(hours)) {
                    return `كل يوم: ${range}`;
                }
                return `${days || "الدوام"}: ${range}`;
            }
            return `${matches.length} أيام دوام مختلفة`;
        }
        return hours.length > 34 ? `${hours.slice(0, 34)}...` : hours;
    }

    if (start && end) return `${days || "كل يوم"}: ${normalizeTimeDisplay(start)} - ${normalizeTimeDisplay(end)}`;
    if (days) return days;
    return "غير محدد";
}

function formatWorkingTimeForTable(item) {
    const text = compactWorkingText(item);
    const cls = text === "غير محدد" ? "work-badge muted" : "work-badge";
    return `<span class="${cls}" title="${escapeHtml(String(item.working_hours || text))}">🕒 ${escapeHtml(text)}</span>`;
}

function getLocationPayload() {
    let lat = toNumberOrNull(getValue("latitude"));
    let lng = toNumberOrNull(getValue("longitude"));

    if (!hasValidLocation(lat, lng) && window.lastPickedLocation) {
        lat = toNumberOrNull(window.lastPickedLocation.lat);
        lng = toNumberOrNull(window.lastPickedLocation.lng);
    }

    if (hasValidLocation(lat, lng)) {
        setValue("latitude", lat);
        setValue("longitude", lng);
        if (typeof updateMapStatusText === "function") updateMapStatusText();
        return { latitude: Number(lat), longitude: Number(lng), map_url: mapsUrl(lat, lng) };
    }

    return { latitude: null, longitude: null, map_url: null };
}

function buildBasePayload(imageUrl, location) {
    return {
        name: getValue("name"),
        owner_name: getValue("ownerName"),
        phone: getValue("phone"),
        address: getValue("address"),
        city: getValue("city"),
        image_url: imageUrl,
        is_active: true,
        latitude: location.latitude,
        longitude: location.longitude,
        map_url: location.map_url
    };
}

function buildEnhancedPayload(basePayload) {
    const normalized = typeof syncGenericWorkingInputs === 'function' ? syncGenericWorkingInputs() : null;
    const schedule = typeof getGenericWeeklySchedule === 'function' ? getGenericWeeklySchedule() : [];
    const workingDays = getValue("workingDays") || normalized?.daysText || "كل يوم";
    const startTime = getValue("startTime") || normalized?.first?.from || "";
    const endTime = getValue("endTime") || normalized?.first?.to || "";
    const workingHours = getValue("workingHours") || normalized?.hoursText || (startTime && endTime ? `${workingDays} ${startTime} - ${endTime}` : "");

    return {
        ...basePayload,
        whatsapp: getValue("whatsapp"),
        email: getValue("email"),
        area: getValue("area"),
        working_days: workingDays,
        start_time: startTime || null,
        end_time: endTime || null,
        working_hours: workingHours,
        working_schedule: schedule,
        is_24_hours: getChecked("is24Hours"),
        home_visit: getChecked("homeVisit"),
        home_sample_collection: getChecked("homeSampleCollection"),
        services: getSelectedServices(),
        about: getValue("about"),
        is_featured: getChecked("isFeatured"),
        is_verified: getChecked("isVerified"),
        rating: toNumberOrNull(getValue("rating")) || 0
    };
}


function parseServices(value) {
    if (!value) return [];
    if (Array.isArray(value)) return value.filter(Boolean);
    if (typeof value === "string") {
        const raw = value.trim();
        if (!raw) return [];
        try {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) return parsed.filter(Boolean);
        } catch (_) {}
        return raw.split(/،|,/).map(x => x.trim()).filter(Boolean);
    }
    return [];
}

function servicesPreview(value) {
    const list = parseServices(value);
    if (!list.length) return "—";
    const first = list.slice(0, 2).map(escapeHtml).join("، ");
    return list.length > 2 ? `${first} +${list.length - 2}` : first;
}

function getSelectedServices() {
    return Array.from(document.querySelectorAll('input[name="services"]:checked'))
        .map(el => String(el.value || "").trim())
        .filter(Boolean);
}

function setSelectedServices(value) {
    const selected = new Set(parseServices(value));
    document.querySelectorAll('input[name="services"]').forEach(el => {
        el.checked = selected.has(el.value);
    });
}

async function queryLaboratories() {
    let result = await supabaseClient
        .from("laboratories")
        .select("*")
        .order("created_at", { ascending: false });

    if (result.error && isMissingColumnError(result.error)) {
        result = await supabaseClient
            .from("laboratories")
            .select("*")
            .order("name", { ascending: true });
    }

    return result;
}

function isMissingColumnError(error) {
    const msg = String(error?.message || "").toLowerCase();
    return msg.includes("column") || msg.includes("schema cache") || msg.includes("could not find");
}

async function loadLaboratories() {
    const { data, error } = await queryLaboratories();

    if (error) {
        alert("خطأ تحميل المختبرات: " + error.message);
        return;
    }

    const table = document.getElementById("laboratoriesTable");
    if (!table) return;
    table.innerHTML = "";

    if (!data || !data.length) {
        table.innerHTML = `<tr><td colspan="12" style="text-align:center;color:#777;padding:24px;">لا توجد مختبرات لعرضها</td></tr>`;
        return;
    }

    data.forEach(item => {
        table.innerHTML += `
            <tr>
                <td>${item.image_url ? `<img src="${item.image_url}" style="width:38px;height:38px;border-radius:10px;object-fit:cover;">` : `<span class="empty-img">—</span>`}</td>
                <td><b>${item.name || ""}</b> ${item.is_verified ? `<span class="lab-badge ok">موثق</span>` : ""} ${item.is_featured ? `<span class="lab-badge blue">مميز</span>` : ""}</td>
                <td>${item.city || ""}</td>
                <td>${item.phone || ""}</td>
                <td>${servicesPreview(item.services)}</td>
                <td>${formatWorkingTimeForTable(item)}</td>
                <td>${item.is_24_hours ? `<span class="lab-badge ok">نعم</span>` : `<span class="lab-badge">لا</span>`}</td>
                <td>${item.home_visit || item.home_sample_collection ? `<span class="lab-badge ok">نعم</span>` : `<span class="lab-badge">لا</span>`}</td>
                <td>${hasValidLocation(item.latitude, item.longitude) ? `<a class="map-link" target="_blank" href="https://maps.google.com/?q=${item.latitude},${item.longitude}">محدد</a>` : "غير محدد"}</td>
                <td>${item.is_active ? `<span class="lab-badge ok">نشط</span>` : `<span class="lab-badge no">متوقف</span>`}</td>
                <td><button onclick="editLaboratory('${item.id}')">تعديل</button></td>
                <td><button onclick="deleteLaboratory('${item.id}')" style="background:#d32f2f;">حذف</button></td>
            </tr>
        `;
    });
}

async function uploadLaboratoryImage(file) {
    const fileExt = file.name.split(".").pop();
    const fileName = `${Date.now()}_${Math.random().toString(36).substring(2)}.${fileExt}`;

    const { error } = await supabaseClient.storage.from("laboratories").upload(fileName, file);
    if (error) throw error;

    const { data } = supabaseClient.storage.from("laboratories").getPublicUrl(fileName);
    return data.publicUrl;
}

async function saveLaboratory() {
    try {
        const isNewLaboratory = !editingLaboratoryId;
        const name = getValue("name");
        const city = getValue("city");

        if (!name || !city) {
            alert("يرجى إدخال اسم المختبر والمدينة");
            return;
        }

        const imageFile = document.getElementById("laboratoryImage")?.files?.[0];
        let imageUrl = currentLaboratoryImageUrl;

        if (imageFile) imageUrl = await uploadLaboratoryImage(imageFile);

        const location = getLocationPayload();
        const basePayload = buildBasePayload(imageUrl, location);
        const enhancedPayload = buildEnhancedPayload(basePayload);

        let error = null;
        let savedId = editingLaboratoryId;
        let usedEnhancedPayload = true;

        if (editingLaboratoryId) {
            let result = await supabaseClient.from("laboratories").update(enhancedPayload).eq("id", editingLaboratoryId).select("id, latitude, longitude, map_url").maybeSingle();
            if (result.error && isMissingColumnError(result.error)) {
                usedEnhancedPayload = false;
                result = await supabaseClient.from("laboratories").update(basePayload).eq("id", editingLaboratoryId).select("id, latitude, longitude, map_url").maybeSingle();
            }
            error = result.error;
        } else {
            let result = await supabaseClient.from("laboratories").insert(enhancedPayload).select("id, latitude, longitude, map_url").maybeSingle();
            if (result.error && isMissingColumnError(result.error)) {
                usedEnhancedPayload = false;
                result = await supabaseClient.from("laboratories").insert(basePayload).select("id, latitude, longitude, map_url").maybeSingle();
            }
            error = result.error;
            savedId = result.data?.id || null;
        }

        if (error) {
            alert("خطأ حفظ المختبر: " + error.message);
            return;
        }

        if (savedId && hasValidLocation(location.latitude, location.longitude)) {
            const verifyUpdate = await supabaseClient.from("laboratories")
                .update({ latitude: location.latitude, longitude: location.longitude, map_url: location.map_url })
                .eq("id", savedId)
                .select("id, latitude, longitude, map_url")
                .maybeSingle();

            if (verifyUpdate.error) {
                alert("تم حفظ المختبر، لكن الموقع لم ينحفظ: " + verifyUpdate.error.message);
                return;
            }
        }

        if (typeof sendNotificationToAllUsers === "function") {
            if (isNewLaboratory) {
                await sendNotificationToAllUsers(
                    "🧪 مختبر جديد",
                    `تمت إضافة مختبر ${name}`,
                    "laboratory",
                    savedId,
                    "laboratory"
                );
            } else {
                await sendNotificationToAllUsers(
                    "🧪 تحديث مختبر",
                    `تم تحديث بيانات مختبر ${name}`,
                    "laboratory_update",
                    savedId,
                    "laboratory"
                );
            }
        }

        alert((isNewLaboratory ? "تمت إضافة المختبر" : "تم تعديل المختبر") + (!usedEnhancedPayload ? "\nملاحظة: بعض الحقول الجديدة لم تُحفظ لأن أعمدتها غير موجودة. شغل ملف SQL المرفق." : ""));

        resetLaboratoryForm();
        document.getElementById("laboratoryModal")?.classList.remove("show");
        await loadLaboratories();

    } catch (e) {
        alert("خطأ: " + e.message);
    }
}

async function editLaboratory(id) {
    const { data, error } = await supabaseClient.from("laboratories").select("*").eq("id", id).maybeSingle();

    if (error || !data) {
        alert("خطأ جلب بيانات المختبر: " + (error?.message || "لم يتم العثور على المختبر"));
        return;
    }

    editingLaboratoryId = id;
    currentLaboratoryImageUrl = data.image_url || null;

    setValue("name", data.name || "");
    setValue("ownerName", data.owner_name || "");
    setValue("phone", data.phone || "");
    setValue("whatsapp", data.whatsapp || "");
    setValue("email", data.email || "");
    setValue("city", data.city || "");
    setValue("area", data.area || "");
    setValue("address", data.address || "");
    setValue("workingDays", data.working_days || "");
    setValue("startTime", (data.start_time || "").slice(0, 5));
    setValue("endTime", (data.end_time || "").slice(0, 5));
    setValue("workingHours", data.working_hours || "");
    if (typeof setGenericWeeklySchedule === "function") setGenericWeeklySchedule(data.working_schedule || data.weekly_schedule || []);
    setValue("about", data.about || "");
    setValue("rating", data.rating ?? "");
    setValue("latitude", data.latitude ?? "");
    setValue("longitude", data.longitude ?? "");

    setChecked("is24Hours", data.is_24_hours);
    setChecked("homeVisit", data.home_visit);
    setChecked("homeSampleCollection", data.home_sample_collection);
    setChecked("isFeatured", data.is_featured);
    setChecked("isVerified", data.is_verified);
    setSelectedServices(data.services);

    if (hasValidLocation(data.latitude, data.longitude)) {
        window.lastPickedLocation = { lat: data.latitude, lng: data.longitude };
    }

    if (typeof updateMapStatusText === "function") updateMapStatusText();

    document.getElementById("saveLaboratoryBtn").innerText = "حفظ التعديل";
    document.getElementById("laboratoryModalTitle").innerText = "تعديل مختبر";
    openLaboratoryModal();
}

function resetLaboratoryForm() {
    editingLaboratoryId = null;
    currentLaboratoryImageUrl = null;
    window.lastPickedLocation = null;

    ["name", "ownerName", "phone", "whatsapp", "email", "address", "city", "area", "workingDays", "startTime", "endTime", "workingHours", "workingSchedule", "about", "rating", "latitude", "longitude"]
        .forEach(id => setValue(id, ""));

    ["is24Hours", "homeVisit", "homeSampleCollection", "isFeatured", "isVerified"]
        .forEach(id => setChecked(id, false));

    setSelectedServices([]);

    if (typeof updateMapStatusText === "function") updateMapStatusText();

    const img = document.getElementById("laboratoryImage");
    if (img) img.value = "";

    const btn = document.getElementById("saveLaboratoryBtn");
    if (btn) btn.innerText = "إضافة مختبر";

    const title = document.getElementById("laboratoryModalTitle");
    if (title) title.innerText = "إضافة مختبر";
}

async function deleteLaboratory(id) {
    if (!confirm("هل تريد حذف المختبر؟")) return;

    const { error } = await supabaseClient.from("laboratories").delete().eq("id", id);

    if (error) {
        alert("خطأ الحذف: " + error.message);
        return;
    }

    loadLaboratories();
}

window.openLaboratoryModal = openLaboratoryModal;
window.closeLaboratoryModal = closeLaboratoryModal;
window.saveLaboratory = saveLaboratory;
window.editLaboratory = editLaboratory;
window.deleteLaboratory = deleteLaboratory;
window.loadLaboratories = loadLaboratories;

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", loadLaboratories);
} else {
    loadLaboratories();
}
