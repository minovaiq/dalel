let editingHospitalId = null;
let currentHospitalImageUrl = null;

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

        if (typeof updateMapStatusText === "function") {
            updateMapStatusText();
        }

        return {
            latitude: Number(lat),
            longitude: Number(lng),
            map_url: mapsUrl(lat, lng)
        };
    }

    return {
        latitude: null,
        longitude: null,
        map_url: null
    };
}

async function loadHospitals() {
    const { data, error } = await supabaseClient
        .from("hospitals")
        .select("*")
        .order("created_at", { ascending: false });

    if (error) {
        alert("خطأ تحميل المستشفيات: " + error.message);
        return;
    }

    const table = document.getElementById("hospitalsTable");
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
                <td>${item.type || ""}</td>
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
                <td>${item.emergency_available ? "نعم" : "لا"}</td>
                <td><button onclick="editHospital('${item.id}')">تعديل</button></td>
                <td><button onclick="deleteHospital('${item.id}')" style="background:#d32f2f;">حذف</button></td>
            </tr>
        `;
    });
}

async function uploadHospitalImage(file) {
    const fileExt = file.name.split(".").pop();
    const fileName = `${Date.now()}_${Math.random().toString(36).substring(2)}.${fileExt}`;

    const { error } = await supabaseClient
        .storage
        .from("hospitals")
        .upload(fileName, file);

    if (error) throw error;

    const { data } = supabaseClient
        .storage
        .from("hospitals")
        .getPublicUrl(fileName);

    return data.publicUrl;
}

async function saveHospital() {
    try {
        const isNewHospital = !editingHospitalId;

        const name = getValue("name");
        const city = getValue("city");

        if (!name || !city) {
            alert("يرجى إدخال اسم المستشفى والمدينة");
            return;
        }

        const imageFile = document.getElementById("hospitalImage")?.files?.[0];
        let imageUrl = currentHospitalImageUrl;

        if (imageFile) {
            imageUrl = await uploadHospitalImage(imageFile);
        }

        const location = getLocationPayload();

        const hospital = normalizeWorkingPayload({
            name: name,
            type: getValue("type"),
            phone: getValue("phone"),
            address: getValue("address"),
            city: city,
            image_url: imageUrl,
            emergency_available: document.getElementById("emergencyAvailable")?.checked || false,
            is_active: true,
            latitude: location.latitude,
            longitude: location.longitude,
            map_url: location.map_url
        });

        let error = null;
        let savedId = editingHospitalId;

        if (editingHospitalId) {
            const result = await supabaseClient
                .from("hospitals")
                .update(hospital)
                .eq("id", editingHospitalId)
                .select("id, latitude, longitude, map_url")
                .maybeSingle();

            error = result.error;
        } else {
            const result = await supabaseClient
                .from("hospitals")
                .insert(hospital)
                .select("id, latitude, longitude, map_url")
                .maybeSingle();

            error = result.error;
            savedId = result.data?.id || null;
        }

        if (error) {
            alert("خطأ حفظ المستشفى: " + error.message);
            return;
        }

        if (savedId && hasValidLocation(location.latitude, location.longitude)) {
            const verifyUpdate = await supabaseClient
                .from("hospitals")
                .update({
                    latitude: location.latitude,
                    longitude: location.longitude,
                    map_url: location.map_url
                })
                .eq("id", savedId)
                .select("id, latitude, longitude, map_url")
                .maybeSingle();

            if (verifyUpdate.error) {
                alert("تم حفظ المستشفى، لكن الموقع لم ينحفظ: " + verifyUpdate.error.message);
                return;
            }

            const saved = verifyUpdate.data;

            if (!saved || !hasValidLocation(saved.latitude, saved.longitude)) {
                alert("تم حفظ المستشفى، لكن الموقع لم يصل لقاعدة البيانات. تأكد من صلاحيات UPDATE لأعمدة latitude و longitude في hospitals.");
                return;
            }
        }

        if (typeof sendNotificationToAllUsers === "function") {
            if (isNewHospital) {
                await sendNotificationToAllUsers(
                    "🏥 مستشفى جديد",
                    `تمت إضافة مستشفى ${name}`,
                    "hospital",
                    savedId,
                    "hospital"
                );
            } else {
                await sendNotificationToAllUsers(
                    "🏥 تحديث مستشفى",
                    `تم تحديث بيانات مستشفى ${name}`,
                    "hospital_update",
                    savedId,
                    "hospital"
                );
            }
        }

        alert(isNewHospital ? "تمت إضافة المستشفى" : "تم تعديل المستشفى");

        resetHospitalForm();
        if (typeof closeEntityModal === "function") closeEntityModal();
        await loadHospitals();

    } catch (e) {
        alert("خطأ: " + e.message);
    }
}

async function editHospital(id) {
    const { data, error } = await supabaseClient
        .from("hospitals")
        .select("*")
        .eq("id", id)
        .maybeSingle();

    if (error || !data) {
        alert("خطأ جلب بيانات المستشفى: " + (error?.message || "لم يتم العثور على المستشفى"));
        return;
    }

    editingHospitalId = id;
    currentHospitalImageUrl = data.image_url || null;

    setValue("name", data.name || "");
    setValue("type", data.type || "");
    setValue("city", data.city || "");
    setValue("address", data.address || "");
    setValue("phone", data.phone || "");
    setValue("latitude", data.latitude ?? "");
    setValue("longitude", data.longitude ?? "");
    setValue("workingDays", data.working_days || "كل يوم");
    setValue("startTime", (data.start_time || "").slice(0, 5));
    setValue("endTime", (data.end_time || "").slice(0, 5));
    setValue("workingHours", data.working_hours || "");
    if (typeof setGenericWeeklySchedule === "function") setGenericWeeklySchedule(data.working_schedule || data.weekly_schedule || []);

    if (hasValidLocation(data.latitude, data.longitude)) {
        window.lastPickedLocation = {
            lat: data.latitude,
            lng: data.longitude
        };
    }

    if (typeof updateMapStatusText === "function") {
        updateMapStatusText();
    }

    const emergency = document.getElementById("emergencyAvailable");
    if (emergency) emergency.checked = data.emergency_available || false;

    document.getElementById("saveHospitalBtn").innerText = "حفظ التعديل";

    if (typeof openEntityModal === "function") openEntityModal("تعديل مستشفى");
    else window.scrollTo({ top: 0, behavior: "smooth" });
}

function resetHospitalForm() {
    editingHospitalId = null;
    currentHospitalImageUrl = null;
    window.lastPickedLocation = null;

    setValue("name", "");
    setValue("type", "");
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

    if (typeof updateMapStatusText === "function") {
        updateMapStatusText();
    }

    const img = document.getElementById("hospitalImage");
    if (img) img.value = "";

    const emergency = document.getElementById("emergencyAvailable");
    if (emergency) emergency.checked = false;

    document.getElementById("saveHospitalBtn").innerText = "إضافة مستشفى";
}

async function deleteHospital(id) {
    if (!confirm("هل تريد حذف المستشفى؟")) return;

    const { error } = await supabaseClient
        .from("hospitals")
        .delete()
        .eq("id", id);

    if (error) {
        alert("خطأ الحذف: " + error.message);
        return;
    }

    loadHospitals();
}

loadHospitals();