let editingPharmacyId = null;
let currentPharmacyImageUrl = null;

function getValue(id) {
    const el = document.getElementById(id);
    return el ? String(el.value || "").trim() : "";
}

function setValue(id, value) {
    const el = document.getElementById(id);
    if (el) el.value = value ?? "";
}

function toNumberOrNull(value) {
    const raw = String(value ?? "").trim().replace(",", ".");
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
}

function hasValidLocation(lat, lng) {
    return (
        Number.isFinite(Number(lat)) &&
        Number.isFinite(Number(lng)) &&
        Number(lat) !== 0 &&
        Number(lng) !== 0
    );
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

function normalizeWorkingPayload(payload) {
    const normalized = typeof syncGenericWorkingInputs === 'function'
        ? syncGenericWorkingInputs()
        : null;

    const workingDays = getValue('workingDays') || normalized?.daysText || 'كل يوم';
    const startTime = getValue('startTime') || normalized?.first?.from || '';
    const endTime = getValue('endTime') || normalized?.first?.to || '';
    const manualHours = getValue('workingHours') || normalized?.hoursText || '';
    const schedule = typeof getGenericWeeklySchedule === 'function' ? getGenericWeeklySchedule() : [];

    return {
        ...payload,
        working_days: workingDays,
        start_time: startTime || null,
        end_time: endTime || null,
        working_hours: manualHours || (startTime && endTime ? `${workingDays} ${startTime} - ${endTime}` : ''),
        working_schedule: schedule
    };
}

function mapsUrl(lat, lng) {
    return hasValidLocation(lat, lng)
        ? `https://maps.google.com/?q=${Number(lat)},${Number(lng)}`
        : null;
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

        return {
            latitude: Number(lat),
            longitude: Number(lng),
            map_url: mapsUrl(lat, lng)
        };
    }

    return { latitude: null, longitude: null, map_url: null };
}

async function loadPharmacies() {
    const { data, error } = await supabaseClient
        .from("pharmacies")
        .select("*")
        .order("created_at", { ascending: false });

    if (error) {
        alert("خطأ تحميل الصيدليات: " + error.message);
        return;
    }

    const table = document.getElementById("pharmaciesTable");
    table.innerHTML = "";

    data.forEach(item => {
        table.innerHTML += `
            <tr>
                <td>
                    ${
                        item.image_url
                            ? `<img src="${item.image_url}" style="width:45px;height:45px;border-radius:50%;object-fit:cover;">`
                            : "لا توجد"
                    }
                </td>
                <td>${item.name || ""}</td>
                <td>${item.city || ""}</td>
                <td>${item.phone || ""}</td>
                <td>${formatWorkingTimeForTable(item)}</td>
                <td>
                    ${
                        hasValidLocation(item.latitude, item.longitude)
                            ? `<a class="map-link" target="_blank" href="https://maps.google.com/?q=${item.latitude},${item.longitude}">محدد</a>`
                            : "غير محدد"
                    }
                </td>
                <td class="pro-tools">
                    <button class="pro-mini-btn" onclick="editPharmacy('${item.id}')">تعديل</button>
                    <button class="pro-mini-btn" onclick="deletePharmacy('${item.id}')">حذف</button>
                </td>
            </tr>
        `;
    });
}

async function uploadPharmacyImage(file) {
    const fileExt = file.name.split(".").pop();
    const fileName = `${Date.now()}_${Math.random().toString(36).substring(2)}.${fileExt}`;

    const { error } = await supabaseClient
        .storage
        .from("pharmacies")
        .upload(fileName, file);

    if (error) throw error;

    const { data } = supabaseClient
        .storage
        .from("pharmacies")
        .getPublicUrl(fileName);

    return data.publicUrl;
}

async function addPharmacy() {
    try {
        const isNewPharmacy = !editingPharmacyId;
        const name = getValue("name");
        const city = getValue("city");

        if (!name || !city) {
            alert("يرجى إدخال اسم الصيدلية والمدينة");
            return;
        }

        const imageFile = document.getElementById("pharmacyImage")?.files?.[0];
        let imageUrl = currentPharmacyImageUrl;

        if (imageFile) {
            imageUrl = await uploadPharmacyImage(imageFile);
        }

        const location = getLocationPayload();

        const pharmacy = normalizeWorkingPayload({
            name: name,
            phone: getValue("phone"),
            address: getValue("address"),
            city: city,
            latitude: location.latitude,
            longitude: location.longitude,
            map_url: location.map_url,
            image_url: imageUrl,
            is_active: true
        });

        let error = null;
        let savedPharmacyId = editingPharmacyId;

        if (editingPharmacyId) {
            const result = await supabaseClient
                .from("pharmacies")
                .update(pharmacy)
                .eq("id", editingPharmacyId);
            error = result.error;
        } else {
            const result = await supabaseClient
                .from("pharmacies")
                .insert(pharmacy)
                .select("id")
                .maybeSingle();
            error = result.error;
            savedPharmacyId = result.data?.id || null;
        }

        if (error) {
            alert("خطأ حفظ الصيدلية: " + error.message);
            return;
        }

        if (typeof sendNotificationToAllUsers === "function") {
            if (isNewPharmacy) {
                await sendNotificationToAllUsers(
                    "💊 صيدلية جديدة",
                    `تمت إضافة صيدلية ${pharmacy.name}`,
                    "pharmacy",
                    savedPharmacyId,
                    "pharmacy"
                );
            } else {
                await sendNotificationToAllUsers(
                    "💊 تحديث صيدلية",
                    `تم تحديث بيانات صيدلية ${pharmacy.name}`,
                    "pharmacy_update",
                    savedPharmacyId,
                    "pharmacy"
                );
            }
        }

        alert(isNewPharmacy ? "تمت إضافة الصيدلية" : "تم تعديل الصيدلية");
        resetPharmacyForm();
        if (typeof closeEntityModal === "function") closeEntityModal();
        await loadPharmacies();

    } catch (e) {
        alert("خطأ: " + e.message);
    }
}

async function editPharmacy(id) {
    const { data, error } = await supabaseClient
        .from("pharmacies")
        .select("*")
        .eq("id", id)
        .maybeSingle();

    if (error || !data) {
        alert("خطأ جلب بيانات الصيدلية: " + (error?.message || "لم يتم العثور على الصيدلية"));
        return;
    }

    editingPharmacyId = id;
    currentPharmacyImageUrl = data.image_url || null;

    setValue("name", data.name || "");
    setValue("phone", data.phone || "");
    setValue("address", data.address || "");
    setValue("city", data.city || "");
    setValue("latitude", data.latitude ?? "");
    setValue("longitude", data.longitude ?? "");
    setValue("workingDays", data.working_days || "كل يوم");
    setValue("startTime", (data.start_time || "").slice(0, 5));
    setValue("endTime", (data.end_time || "").slice(0, 5));
    setValue("workingHours", data.working_hours || "");
    if (typeof setGenericWeeklySchedule === "function") setGenericWeeklySchedule(data.working_schedule || data.weekly_schedule || []);

    if (hasValidLocation(data.latitude, data.longitude)) {
        window.lastPickedLocation = { lat: data.latitude, lng: data.longitude };
    }

    if (typeof updateMapStatusText === "function") updateMapStatusText();

    const btn = document.querySelector("button[onclick='addPharmacy()']");
    if (btn) btn.innerText = "حفظ التعديل";

    if (typeof openEntityModal === "function") openEntityModal("تعديل صيدلية");
    else window.scrollTo({ top: 0, behavior: "smooth" });
}

function resetPharmacyForm() {
    editingPharmacyId = null;
    currentPharmacyImageUrl = null;
    window.lastPickedLocation = null;

    setValue("name", "");
    setValue("phone", "");
    setValue("address", "");
    setValue("city", "");
    setValue("latitude", "");
    setValue("longitude", "");
    setValue("workingDays", "كل يوم");
    setValue("startTime", "08:00");
    setValue("endTime", "19:00");
    setValue("workingHours", "");
    if (typeof setGenericWeeklySchedule === "function") setGenericWeeklySchedule([]);

    const img = document.getElementById("pharmacyImage");
    if (img) img.value = "";

    if (typeof updateMapStatusText === "function") updateMapStatusText();

    const btn = document.querySelector("button[onclick='addPharmacy()']");
    if (btn) btn.innerText = "إضافة صيدلية";
}

async function deletePharmacy(id) {
    if (!confirm("هل تريد حذف الصيدلية؟")) return;

    const { error } = await supabaseClient
        .from("pharmacies")
        .delete()
        .eq("id", id);

    if (error) {
        alert("خطأ الحذف: " + error.message);
        return;
    }

    loadPharmacies();
}

loadPharmacies();
