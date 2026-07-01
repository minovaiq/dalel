let editingDoctorId = null;
let currentImageUrl = null;
let originalDoctor = null;

function getEl(id) {
    return document.getElementById(id);
}

function getTextValue(id) {
    const el = getEl(id);
    return el ? String(el.value || "").trim() : "";
}

function setTextValue(id, value) {
    const el = getEl(id);
    if (el) el.value = value ?? "";
}

async function loadSpecialtiesForDoctorSelect(selectedValue = "") {
    const select = getEl("specialty");
    if (!select) return;

    const previousValue = selectedValue || select.value || "";

    select.innerHTML = '<option value="">جاري تحميل التخصصات...</option>';

    try {
        const { data, error } = await supabaseClient
            .from("specialties")
            .select("name, sort_order, is_active")
            .eq("is_active", true)
            .order("sort_order", { ascending: true })
            .order("name", { ascending: true });

        if (error) throw error;

        const specialties = (data || [])
            .map(item => String(item.name || "").trim())
            .filter(Boolean);

        select.innerHTML = '<option value="">اختر التخصص</option>';

        specialties.forEach(name => {
            const option = document.createElement("option");
            option.value = name;
            option.textContent = name;
            select.appendChild(option);
        });

        if (previousValue) {
            const exists = specialties.some(name => name === previousValue);

            if (!exists) {
                const option = document.createElement("option");
                option.value = previousValue;
                option.textContent = `${previousValue} - غير موجود حالياً`;
                select.appendChild(option);
            }

            select.value = previousValue;
        }
    } catch (e) {
        console.error("Load specialties error:", e);
        select.innerHTML = '<option value="">تعذر تحميل التخصصات</option>';
    }
}

function getNumericValueOrNull(id) {
    const raw = getTextValue(id).replace(",", ".");
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
}

function hasValidLocation(lat, lng) {
    const a = Number(lat);
    const b = Number(lng);
    return Number.isFinite(a) && Number.isFinite(b) && a !== 0 && b !== 0;
}

function buildDoctorMapUrl(lat, lng) {
    return hasValidLocation(lat, lng)
        ? `https://maps.google.com/?q=${Number(lat)},${Number(lng)}`
        : "";
}

function parseLatLngFromMapsUrl(url) {
    if (!url) return null;
    const text = String(url);
    const match = text.match(/(?:q=|@)(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
    if (!match) return null;
    const lat = Number(match[1]);
    const lng = Number(match[2]);
    return hasValidLocation(lat, lng) ? { lat, lng } : null;
}

function readDoctorLocationFromForm() {
    let latitude = getNumericValueOrNull("latitude");
    let longitude = getNumericValueOrNull("longitude");
    let locationUrl = getTextValue("locationUrl") || getTextValue("mapUrl");

    const parsed = parseLatLngFromMapsUrl(locationUrl);

    if (!hasValidLocation(latitude, longitude) && parsed) {
        latitude = parsed.lat;
        longitude = parsed.lng;
    }

    if (hasValidLocation(latitude, longitude)) {
        latitude = Number(latitude);
        longitude = Number(longitude);
        locationUrl = buildDoctorMapUrl(latitude, longitude);

        setTextValue("latitude", latitude);
        setTextValue("longitude", longitude);
        setTextValue("locationUrl", locationUrl);
        setTextValue("mapUrl", locationUrl);
    } else {
        latitude = null;
        longitude = null;
        locationUrl = "";
    }

    if (typeof updateMapStatusText === "function") {
        updateMapStatusText();
    }

    return {
        latitude,
        longitude,
        location_url: locationUrl,
        map_url: locationUrl
    };
}

async function verifyDoctorLocationSaved(id, expectedLat, expectedLng) {
    if (!id || !hasValidLocation(expectedLat, expectedLng)) return true;

    const { data, error } = await supabaseClient
        .from("doctors")
        .select("id, latitude, longitude, location_url, map_url")
        .eq("id", id)
        .maybeSingle();

    if (error) {
        throw error;
    }

    return hasValidLocation(data?.latitude, data?.longitude);
}

async function saveDoctorLocationOnly(id, location) {
    if (!id || !hasValidLocation(location.latitude, location.longitude)) return;

    const locationPayload = {
        latitude: Number(location.latitude),
        longitude: Number(location.longitude),
        location_url: location.location_url,
        map_url: location.map_url,
        updated_at: new Date().toISOString()
    };

    const { error } = await supabaseClient
        .from("doctors")
        .update(locationPayload)
        .eq("id", id);

    if (error) {
        throw error;
    }
}

async function loadDoctors() {
    const { data, error } = await supabaseClient
        .from("doctors")
        .select("*")
        .order("created_at", { ascending: false });

    if (error) {
        alert("خطأ تحميل الأطباء: " + error.message);
        return;
    }

    const table = getEl("doctorsTable");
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
                <td>${item.full_name || item.name || ""}</td>
                <td>${item.specialty || ""}</td>
                <td>${item.city || ""}</td>
                <td>${hasValidLocation(item.latitude, item.longitude) ? `<a class="map-link" target="_blank" href="${buildDoctorMapUrl(item.latitude, item.longitude)}">محدد</a>` : "غير محدد"}</td>
                <td>
                    <button onclick="editDoctor('${item.id}')">تعديل</button>
                </td>
                <td>
                    <button onclick="deleteDoctor('${item.id}')" style="background:#d32f2f;">حذف</button>
                </td>
            </tr>
        `;
    });
}

async function uploadDoctorImage(file) {
    const fileExt = file.name.split(".").pop();
    const fileName =
        `${Date.now()}_${Math.random().toString(36).substring(2)}.${fileExt}`;

    const { error } = await supabaseClient
        .storage
        .from("doctors")
        .upload(fileName, file);

    if (error) throw error;

    const { data } = supabaseClient
        .storage
        .from("doctors")
        .getPublicUrl(fileName);

    return data.publicUrl;
}



/* =====================================================
   Weekly schedule helpers
   Stores a structured schedule and also keeps working_hours readable.
   ===================================================== */
function getDoctorWeeklySchedule(){
    const rows = Array.from(document.querySelectorAll("#doctorWeeklySchedule .schedule-row"));
    return rows.map(row => {
        const day = row.dataset.day || "";
        const enabled = row.querySelector(".schedule-enabled")?.checked || false;
        const from = row.querySelector(".schedule-from")?.value || "";
        const to = row.querySelector(".schedule-to")?.value || "";
        return { day, enabled, from, to };
    });
}

function doctorScheduleToText(schedule){
    const active = (schedule || []).filter(x => x.enabled);
    if(!active.length) return "";
    return active.map(x => `${x.day} ${x.from || "--:--"} - ${x.to || "--:--"}`).join("، ");
}

function setDoctorWeeklySchedule(schedule){
    const rows = Array.from(document.querySelectorAll("#doctorWeeklySchedule .schedule-row"));
    const list = Array.isArray(schedule) ? schedule : [];

    rows.forEach(row => {
        const day = row.dataset.day || "";
        const match = list.find(x => x.day === day);
        const enabledEl = row.querySelector(".schedule-enabled");
        const fromEl = row.querySelector(".schedule-from");
        const toEl = row.querySelector(".schedule-to");

        const enabled = !!match?.enabled;
        if(enabledEl) enabledEl.checked = enabled;
        if(fromEl) fromEl.value = match?.from || "09:00";
        if(toEl) toEl.value = match?.to || "14:00";

        row.classList.toggle("active", enabled);
    });

    setTextValue("workingHours", doctorScheduleToText(getDoctorWeeklySchedule()));
}

function parseDoctorSchedule(value){
    if(!value) return [];
    if(Array.isArray(value)) return value;
    if(typeof value === "object") return Array.isArray(value.days) ? value.days : [];
    if(typeof value === "string"){
        try{
            const parsed = JSON.parse(value);
            if(Array.isArray(parsed)) return parsed;
            if(parsed && Array.isArray(parsed.days)) return parsed.days;
        }catch(_e){}
    }
    return [];
}

function bindDoctorWeeklySchedule(){
    const box = document.getElementById("doctorWeeklySchedule");
    if(!box || box.dataset.bound === "1") return;

    box.dataset.bound = "1";
    box.addEventListener("change", () => {
        setDoctorWeeklySchedule(getDoctorWeeklySchedule());
    });
    box.addEventListener("input", () => {
        setTextValue("workingHours", doctorScheduleToText(getDoctorWeeklySchedule()));
    });

    setDoctorWeeklySchedule([]);
}

function normalizeDoctorScheduleForCompare(value){
    return parseDoctorSchedule(value)
        .map(item => ({
            day: String(item.day || item.name || "").trim(),
            enabled: !!(item.enabled ?? item.is_open ?? item.active),
            from: String(item.from || item.start || item.start_time || "").trim(),
            to: String(item.to || item.end || item.end_time || "").trim()
        }))
        .filter(item => item.day)
        .sort((a, b) => a.day.localeCompare(b.day));
}

function scheduleTextForCompare(value){
    return normalizeDoctorScheduleForCompare(value)
        .filter(item => item.enabled)
        .map(item => `${item.day}|${item.from}|${item.to}`)
        .join(";");
}

function sameText(a, b){
    return String(a ?? "").trim() === String(b ?? "").trim();
}

function sameNumber(a, b){
    const x = Number(a || 0);
    const y = Number(b || 0);
    return Math.abs(x - y) < 0.000001;
}

function sameSchedule(a, b){
    return scheduleTextForCompare(a) === scheduleTextForCompare(b);
}

function detectDoctorChanges(oldDoctor, newDoctor){
    if(!oldDoctor) return [];

    const changes = [];

    const oldSchedule = oldDoctor.working_schedule ?? oldDoctor.weekly_schedule ?? [];
    const newSchedule = newDoctor.working_schedule ?? newDoctor.weekly_schedule ?? [];
    const oldWorkingHours = oldDoctor.working_hours || doctorScheduleToText(parseDoctorSchedule(oldSchedule));
    const newWorkingHours = newDoctor.working_hours || doctorScheduleToText(parseDoctorSchedule(newSchedule));

    // الأولوية للدوام: إذا تغيّرت الأيام أو الأوقات، نرسل schedule حتى لا يظهر إشعار عام
    if(!sameSchedule(oldSchedule, newSchedule) || !sameText(oldWorkingHours, newWorkingHours)){
        changes.push("schedule");
    }

    if(!sameText(oldDoctor.phone, newDoctor.phone) ||
       !sameText(oldDoctor.whatsapp, newDoctor.whatsapp)){
        changes.push("contact");
    }

    if(!sameText(oldDoctor.clinic_address, newDoctor.clinic_address) ||
       !sameText(oldDoctor.address, newDoctor.address) ||
       !sameNumber(oldDoctor.latitude, newDoctor.latitude) ||
       !sameNumber(oldDoctor.longitude, newDoctor.longitude)){
        changes.push("location");
    }

    if(!sameNumber(oldDoctor.consultation_fee, newDoctor.consultation_fee)){
        changes.push("fee");
    }

    if(!sameText(oldDoctor.image_url, newDoctor.image_url)){
        changes.push("photo");
    }

    if(!sameText(oldDoctor.specialty, newDoctor.specialty)){
        changes.push("specialty");
    }

    if(!sameText(oldDoctor.description, newDoctor.description)){
        changes.push("details");
    }

    return [...new Set(changes)];
}

function buildDoctorUpdateNotification(doctorName, changes){
    const name = doctorName || "الطبيب";
    const list = Array.isArray(changes) ? changes : [];

    if(list.includes("schedule") || list.includes("working_hours")){
        return {
            title: "🕒 تم تحديث دوام الطبيب",
            body: `تم تحديث أيام أو أوقات دوام ${name}.`
        };
    }

    if(list.includes("location")){
        return {
            title: "📍 تم تحديث موقع العيادة",
            body: `تم تغيير موقع أو عنوان عيادة ${name}.`
        };
    }

    if(list.includes("contact")){
        return {
            title: "📞 تم تحديث أرقام التواصل",
            body: `تم تحديث رقم الهاتف أو الواتساب الخاص بـ ${name}.`
        };
    }

    if(list.includes("fee")){
        return {
            title: "💰 تم تحديث الكشفية",
            body: `تم تعديل أجور الكشف لدى ${name}.`
        };
    }

    if(list.includes("photo")){
        return {
            title: "🖼️ تم تحديث صورة الطبيب",
            body: `تم تحديث صورة ${name}.`
        };
    }

    if(list.includes("specialty")){
        return {
            title: "🩺 تم تحديث تخصص الطبيب",
            body: `تم تحديث تخصص ${name}.`
        };
    }

    return {
        title: "✨ تم تحديث بيانات الطبيب",
        body: `تم تحديث معلومات ${name}، اضغط للاطلاع على التغييرات.`
    };
}

async function notifyDoctorFollowersIfNeeded(doctorId, doctorName, changes = []){
    if(!doctorId || typeof supabaseClient?.functions?.invoke !== "function") return;
    if(Array.isArray(changes) && changes.length === 0) return;

    const notification = buildDoctorUpdateNotification(doctorName, changes);

    try{
        const { error } = await supabaseClient.functions.invoke(
            "send-doctor-followers-notification",
            {
                body:{
                    doctor_id: doctorId,
                    doctor_name: doctorName || "الطبيب",
                    changes: changes,
                    title: notification.title,
                    body: notification.body,
                    type: "doctor_update",
                    target_type: "doctor",
                    target_id: doctorId,
                    update_type: Array.isArray(changes) ? (changes[0] || "general") : "general"
                }
            }
        );

        if(error) console.warn("Doctor followers notification skipped:", error.message || error);
    }catch(e){
        console.warn("Doctor followers notification skipped:", e?.message || e);
    }
}

document.addEventListener("DOMContentLoaded", bindDoctorWeeklySchedule);

async function saveDoctor() {
    try {
        const isNewDoctor = !editingDoctorId;

        const doctorName = getTextValue("doctorName");
        if (!doctorName) {
            alert("يرجى إدخال اسم الطبيب");
            return;
        }

        const specialty = getTextValue("specialty");
        const city = getTextValue("city");

        if (!specialty || !city) {
            alert("يرجى اختيار التخصص وإدخال المدينة");
            return;
        }

        const imageFile = getEl("doctorImage").files[0];
        let imageUrl = currentImageUrl;

        if (imageFile) {
            imageUrl = await uploadDoctorImage(imageFile);
        }

        const location = readDoctorLocationFromForm();
        const weeklySchedule = getDoctorWeeklySchedule();
        const workingHoursText = doctorScheduleToText(weeklySchedule);

        const doctor = {
            full_name: doctorName,
            name: doctorName,
            specialty: specialty,
            city: city,
            clinic_name: "العيادة",
            clinic_address: getTextValue("clinicAddress"),
            phone: getTextValue("phone"),
            whatsapp: getTextValue("whatsapp"),
            location_url: location.location_url,
            map_url: location.map_url,
            latitude: location.latitude,
            longitude: location.longitude,
            experience_years: Number(getTextValue("experienceYears") || 0),
            working_hours: workingHoursText || getTextValue("workingHours"),
            working_schedule: weeklySchedule,
            weekly_schedule: weeklySchedule,
            rating: Number(getTextValue("rating") || 5),
            consultation_fee: Number(getTextValue("fee") || 0),
            description: getTextValue("description"),
            image_url: imageUrl,
            is_featured: getEl("isFeatured").checked,
            is_active: true,
            updated_at: new Date().toISOString()
        };

        let error = null;
        let savedDoctorId = editingDoctorId;

        async function persistDoctorPayload(payload){
            if (editingDoctorId) {
                const result = await supabaseClient
                    .from("doctors")
                    .update(payload)
                    .eq("id", editingDoctorId)
                    .select("id")
                    .maybeSingle();

                return result;
            }

            const result = await supabaseClient
                .from("doctors")
                .insert(payload)
                .select("id")
                .maybeSingle();

            return result;
        }

        let result = await persistDoctorPayload(doctor);
        error = result.error;
        savedDoctorId = editingDoctorId || result.data?.id || null;

        // توافق احتياطي إذا لم يتم تشغيل SQL الخاص بعمود working_schedule بعد
        if (error && String(error.message || "").includes("working_schedule")) {
            const fallbackDoctor = { ...doctor };
            delete fallbackDoctor.working_schedule;
            result = await persistDoctorPayload(fallbackDoctor);
            error = result.error;
            savedDoctorId = editingDoctorId || result.data?.id || null;
        }

        if (error) {
            alert("خطأ حفظ الطبيب: " + error.message);
            return;
        }

        // حفظ ثاني خاص بالموقع مثل الصيدليات، حتى لو تحديث الطبيب الأساسي تجاهل الموقع لأي سبب
        if (hasValidLocation(location.latitude, location.longitude) && savedDoctorId) {
            await saveDoctorLocationOnly(savedDoctorId, location);

            const ok = await verifyDoctorLocationSaved(
                savedDoctorId,
                location.latitude,
                location.longitude
            );

            if (!ok) {
                alert("تم حفظ الطبيب، لكن الموقع لم ينحفظ. تأكد من صلاحيات تحديث أعمدة latitude و longitude في جدول doctors.");
                return;
            }
        }

        if (!isNewDoctor && savedDoctorId) {
            const changes = detectDoctorChanges(originalDoctor, doctor);
            console.log("Doctor update changes:", changes);
            await notifyDoctorFollowersIfNeeded(savedDoctorId, doctorName, changes);

await sendNotificationToAllUsers(
    "🕒 تم تحديث دوام الطبيب",
    `تم تحديث بيانات الطبيب ${doctorName}.`,
    "doctor_update",
    savedDoctorId,
    "doctor"
);
        }

        if (isNewDoctor && typeof sendNotificationToAllUsers === "function") {
            await sendNotificationToAllUsers(
                "👨‍⚕️ طبيب جديد",
                `تمت إضافة الدكتور ${doctorName} في قسم ${specialty}`,
                "doctor",
                savedDoctorId,
                "doctor"
            );
        }

        alert(isNewDoctor ? "تمت إضافة الطبيب بنجاح" : "تم تعديل الطبيب بنجاح");

        resetForm();
        if (typeof closeEntityModal === "function") closeEntityModal();
        await loadDoctors();

    } catch (e) {
        alert("خطأ: " + e.message);
    }
}

async function editDoctor(id) {
    const { data, error } = await supabaseClient
        .from("doctors")
        .select("*")
        .eq("id", id)
        .maybeSingle();

    if (error) {
        alert("خطأ جلب بيانات الطبيب: " + error.message);
        return;
    }

    if (!data) {
        alert("لم يتم العثور على الطبيب");
        return;
    }

    editingDoctorId = id;
    currentImageUrl = data.image_url || null;
    originalDoctor = typeof structuredClone === "function"
        ? structuredClone(data)
        : JSON.parse(JSON.stringify(data));

    setTextValue("doctorName", data.full_name || data.name || "");
    await loadSpecialtiesForDoctorSelect(data.specialty || "");
    setTextValue("city", data.city || "");
    setTextValue("clinicAddress", data.clinic_address || "");
    setTextValue("phone", data.phone || "");
    setTextValue("whatsapp", data.whatsapp || "");
    setTextValue("locationUrl", data.location_url || data.map_url || "");

    let editLatitude = data.latitude ?? "";
    let editLongitude = data.longitude ?? "";

    if (!hasValidLocation(editLatitude, editLongitude)) {
        const parsedLocation = parseLatLngFromMapsUrl(data.location_url || data.map_url || "");
        if (parsedLocation) {
            editLatitude = parsedLocation.lat;
            editLongitude = parsedLocation.lng;
        }
    }

    setTextValue("latitude", editLatitude);
    setTextValue("longitude", editLongitude);

    if (hasValidLocation(editLatitude, editLongitude)) {
        const url = buildDoctorMapUrl(editLatitude, editLongitude);
        setTextValue("locationUrl", url);
        setTextValue("mapUrl", url);
    }

    if (typeof updateMapStatusText === "function") updateMapStatusText();

    setTextValue("experienceYears", data.experience_years || "");
    setTextValue("workingHours", data.working_hours || "");
    setDoctorWeeklySchedule(parseDoctorSchedule(data.working_schedule || data.weekly_schedule));
    setTextValue("rating", data.rating || 5);
    setTextValue("fee", data.consultation_fee || "");
    setTextValue("description", data.description || "");
    getEl("isFeatured").checked = data.is_featured || false;

    getEl("saveDoctorBtn").innerText = "حفظ التعديل";

    if (typeof openEntityModal === "function") openEntityModal("تعديل طبيب");
    else window.scrollTo({ top: 0, behavior: "smooth" });
}

function resetForm() {
    editingDoctorId = null;
    currentImageUrl = null;
    originalDoctor = null;

    setTextValue("doctorName", "");
    setTextValue("specialty", "");
    loadSpecialtiesForDoctorSelect();
    setTextValue("city", "");
    setTextValue("clinicAddress", "");
    setTextValue("phone", "");
    setTextValue("whatsapp", "");
    setTextValue("locationUrl", "");
    setTextValue("mapUrl", "");
    setTextValue("latitude", "");
    setTextValue("longitude", "");

    if (typeof updateMapStatusText === "function") updateMapStatusText();

    setTextValue("experienceYears", "");
    setTextValue("workingHours", "");
    setDoctorWeeklySchedule([]);
    setTextValue("rating", "5");
    setTextValue("fee", "");
    setTextValue("description", "");
    getEl("doctorImage").value = "";
    getEl("isFeatured").checked = false;

    getEl("saveDoctorBtn").innerText = "إضافة طبيب";
}

async function deleteDoctor(id) {
    if (!confirm("هل تريد حذف الطبيب؟")) return;

    const { error } = await supabaseClient
        .from("doctors")
        .delete()
        .eq("id", id);

    if (error) {
        alert("خطأ الحذف: " + error.message);
        return;
    }

    loadDoctors();
}

async function initDoctorsPage() {
    await loadSpecialtiesForDoctorSelect();
    await loadDoctors();
}

initDoctorsPage();
