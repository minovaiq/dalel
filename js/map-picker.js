let mapPickerMap = null;
let mapPickerMarker = null;
let mapTargetPrefix = "";
let mapPickerActiveBaseLayer = null;
let mapPickerActiveLabelLayer = null;
let mapPickerLayerMode = "street";

const MAP_PICKER_LAYERS = {
    street: {
        label: "عادي",
        icon: "🗺️",
        url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
        maxZoom: 19,
        attribution: "© OpenStreetMap"
    },
    satellite: {
        label: "فضائي",
        icon: "🌍",
        url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        maxZoom: 19,
        attribution: "Tiles © Esri"
    },
    hybrid: {
        label: "هجين",
        icon: "🛰️",
        url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        labelUrl: "https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
        maxZoom: 19,
        attribution: "Tiles © Esri"
    },
    terrain: {
        label: "تضاريس",
        icon: "⛰️",
        url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
        maxZoom: 17,
        attribution: "© OpenTopoMap"
    },
    light: {
        label: "فاتح",
        icon: "☀️",
        url: "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
        maxZoom: 20,
        attribution: "© OpenStreetMap © CARTO"
    }
};

function getInputValue(id) {
    const el = document.getElementById(id);
    return el ? String(el.value || "").trim() : "";
}

function setInputValue(id, value) {
    const el = document.getElementById(id);
    if (!el) return;

    el.value = value ?? "";

    // مهم حتى أي كود يسمع input/change يعرف أن القيمة تغيرت
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
}

function buildGoogleMapsUrl(lat, lng) {
    return lat !== "" && lng !== "" && lat != null && lng != null
        ? `https://maps.google.com/?q=${lat},${lng}`
        : "";
}

function setLocationUrlEverywhere(lat, lng, prefix = "") {
    const url = buildGoogleMapsUrl(lat, lng);

    // الحقول العامة المستخدمة بصفحة الأطباء
    setInputValue("locationUrl", url);
    setInputValue("mapUrl", url);

    // حقول محتملة ببقية الصفحات إذا تستخدم prefix
    if (prefix) {
        setInputValue(`${prefix}LocationUrl`, url);
        setInputValue(`${prefix}MapUrl`, url);
    }

    return url;
}

function setPickedLocationToForm(lat, lng, prefix = "") {
    const fixedLat = Number(lat).toFixed(7);
    const fixedLng = Number(lng).toFixed(7);

    const latId = prefix ? `${prefix}Latitude` : "latitude";
    const lngId = prefix ? `${prefix}Longitude` : "longitude";

    setInputValue(latId, fixedLat);
    setInputValue(lngId, fixedLng);
    setLocationUrlEverywhere(fixedLat, fixedLng, prefix);

    if (typeof updateMapStatusText === "function") {
        updateMapStatusText(prefix);
    }

    return {
        latitude: fixedLat,
        longitude: fixedLng,
        url: buildGoogleMapsUrl(fixedLat, fixedLng)
    };
}

function openMapPicker(prefix = "") {
    mapTargetPrefix = prefix || "";

    const modal = document.getElementById("mapPickerModal");
    if (!modal) {
        alert("نافذة الخريطة غير موجودة في الصفحة");
        return;
    }

    const latId = mapTargetPrefix ? `${mapTargetPrefix}Latitude` : "latitude";
    const lngId = mapTargetPrefix ? `${mapTargetPrefix}Longitude` : "longitude";

    let lat = parseFloat(getInputValue(latId));
    let lng = parseFloat(getInputValue(lngId));

    if (Number.isNaN(lat) || Number.isNaN(lng)) {
        // نقطة افتراضية قريبة من الحويجة
        lat = 35.3256525;
        lng = 43.7751010;
    }

    modal.classList.add("show");
    setTimeout(() => initMapPicker(lat, lng), 120);
}

function initMapPicker(lat, lng) {
    if (typeof L === "undefined") {
        alert("مكتبة الخريطة لم يتم تحميلها");
        return;
    }

    if (!mapPickerMap) {
        mapPickerMap = L.map("mapPickerCanvas", {
            zoomControl: true,
            attributionControl: true
        }).setView([lat, lng], 15);

        setMapPickerLayer(mapPickerLayerMode, false);
        ensureMapPickerLayerSwitcher();

        mapPickerMarker = L.marker([lat, lng], { draggable: true }).addTo(mapPickerMap);

        mapPickerMap.on("click", function (e) {
            setMapPickerPosition(e.latlng.lat, e.latlng.lng);
        });

        mapPickerMarker.on("dragend", function () {
            const p = mapPickerMarker.getLatLng();
            setMapPickerPosition(p.lat, p.lng);
        });
    } else {
        ensureMapPickerLayerSwitcher();
        mapPickerMap.setView([lat, lng], 15);
        mapPickerMarker.setLatLng([lat, lng]);
    }

    setMapPickerPosition(lat, lng);

    setTimeout(function () {
        mapPickerMap.invalidateSize();
    }, 150);
}


function setMapPickerLayer(mode = "street", updateButtons = true) {
    if (!mapPickerMap || typeof L === "undefined") return;

    const layerConfig = MAP_PICKER_LAYERS[mode] || MAP_PICKER_LAYERS.street;

    if (mapPickerActiveBaseLayer) {
        mapPickerMap.removeLayer(mapPickerActiveBaseLayer);
        mapPickerActiveBaseLayer = null;
    }

    if (mapPickerActiveLabelLayer) {
        mapPickerMap.removeLayer(mapPickerActiveLabelLayer);
        mapPickerActiveLabelLayer = null;
    }

    mapPickerActiveBaseLayer = L.tileLayer(layerConfig.url, {
        maxZoom: layerConfig.maxZoom || 19,
        attribution: layerConfig.attribution || ""
    }).addTo(mapPickerMap);

    if (layerConfig.labelUrl) {
        mapPickerActiveLabelLayer = L.tileLayer(layerConfig.labelUrl, {
            maxZoom: layerConfig.maxZoom || 19,
            attribution: ""
        }).addTo(mapPickerMap);
    }

    mapPickerLayerMode = mode;

    if (updateButtons) {
        updateMapPickerLayerButtons();
        setTimeout(function () {
            mapPickerMap.invalidateSize();
        }, 80);
    }
}

function ensureMapPickerLayerSwitcher() {
    const box = document.querySelector(".map-picker-box");
    const canvas = document.getElementById("mapPickerCanvas");
    if (!box || !canvas || document.getElementById("mapPickerLayerSwitcher")) {
        updateMapPickerLayerButtons();
        return;
    }

    const switcher = document.createElement("div");
    switcher.id = "mapPickerLayerSwitcher";
    switcher.className = "map-picker-layers";

    Object.keys(MAP_PICKER_LAYERS).forEach(function (key) {
        const layer = MAP_PICKER_LAYERS[key];
        const button = document.createElement("button");
        button.type = "button";
        button.className = "map-layer-btn";
        button.dataset.layer = key;
        button.innerHTML = `<span>${layer.icon}</span><b>${layer.label}</b>`;
        button.onclick = function () {
            setMapPickerLayer(key);
        };
        switcher.appendChild(button);
    });

    canvas.parentNode.insertBefore(switcher, canvas);
    updateMapPickerLayerButtons();
}

function updateMapPickerLayerButtons() {
    const buttons = document.querySelectorAll(".map-layer-btn");
    buttons.forEach(function (button) {
        const active = button.dataset.layer === mapPickerLayerMode;
        button.classList.toggle("active", active);
    });
}

function setMapPickerPosition(lat, lng) {
    const fixedLat = Number(lat).toFixed(7);
    const fixedLng = Number(lng).toFixed(7);

    if (mapPickerMarker) {
        mapPickerMarker.setLatLng([Number(fixedLat), Number(fixedLng)]);
    }

    setInputValue("mapPickerLat", fixedLat);
    setInputValue("mapPickerLng", fixedLng);
}

function saveMapPickerLocation() {
    const lat = getInputValue("mapPickerLat");
    const lng = getInputValue("mapPickerLng");

    if (!lat || !lng || Number.isNaN(Number(lat)) || Number.isNaN(Number(lng))) {
        alert("اختر الموقع من الخريطة أولاً");
        return;
    }

    setPickedLocationToForm(lat, lng, mapTargetPrefix);
    closeMapPicker();
}

function closeMapPicker() {
    const modal = document.getElementById("mapPickerModal");
    if (modal) modal.classList.remove("show");
}

function getCurrentBrowserLocation(prefix = "") {
    if (!navigator.geolocation) {
        alert("المتصفح لا يدعم تحديد الموقع الحالي");
        return;
    }

    navigator.geolocation.getCurrentPosition(
        function (pos) {
            setPickedLocationToForm(
                pos.coords.latitude,
                pos.coords.longitude,
                prefix || ""
            );
        },
        function () {
            alert("تعذر جلب الموقع الحالي. تأكد من السماح للموقع باستخدام GPS.");
        },
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
}

function clearPickedLocation(prefix = "") {
    const latId = prefix ? `${prefix}Latitude` : "latitude";
    const lngId = prefix ? `${prefix}Longitude` : "longitude";

    setInputValue(latId, "");
    setInputValue(lngId, "");
    setInputValue("locationUrl", "");
    setInputValue("mapUrl", "");

    if (prefix) {
        setInputValue(`${prefix}LocationUrl`, "");
        setInputValue(`${prefix}MapUrl`, "");
    }

    if (typeof updateMapStatusText === "function") {
        updateMapStatusText(prefix);
    }
}

function updateMapStatusText(prefix = "") {
    const latId = prefix ? `${prefix}Latitude` : "latitude";
    const lngId = prefix ? `${prefix}Longitude` : "longitude";
    const lat = getInputValue(latId);
    const lng = getInputValue(lngId);
    const status = document.getElementById(prefix ? `${prefix}MapStatus` : "mapStatus");

    if (!status) return;

    if (lat && lng && !Number.isNaN(Number(lat)) && !Number.isNaN(Number(lng))) {
        status.innerHTML = `✅ الموقع محدد <span>${lat}, ${lng}</span>`;
        status.classList.add("ok");
    } else {
        status.innerHTML = "⚠️ الموقع غير محدد";
        status.classList.remove("ok");
    }
}

// توافق مع أسماء قديمة إن وجدت بالصفحات
window.savePickedLocation = saveMapPickerLocation;
window.openMapPicker = openMapPicker;
window.closeMapPicker = closeMapPicker;
window.getCurrentBrowserLocation = getCurrentBrowserLocation;
window.clearPickedLocation = clearPickedLocation;
window.updateMapStatusText = updateMapStatusText;

function handleMapPickerBackdrop(event) {
    if (event && event.target && event.target.id === "mapPickerModal") {
        closeMapPicker();
    }
}

function centerMapPickerOnBrowserLocation() {
    if (!navigator.geolocation) {
        alert("المتصفح لا يدعم تحديد الموقع الحالي");
        return;
    }

    navigator.geolocation.getCurrentPosition(
        function (pos) {
            const lat = pos.coords.latitude;
            const lng = pos.coords.longitude;
            if (mapPickerMap) {
                mapPickerMap.setView([lat, lng], 17);
            }
            setMapPickerPosition(lat, lng);
        },
        function () {
            alert("تعذر جلب الموقع الحالي. تأكد من السماح للمتصفح باستخدام الموقع.");
        },
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
}

async function searchMapPickerLocation() {
    const input = document.getElementById("mapPickerSearch");
    const query = input ? String(input.value || "").trim() : "";

    if (!query) {
        alert("اكتب اسم المنطقة أو الشارع أولاً");
        return;
    }

    try {
        const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`;
        const res = await fetch(url, {
            headers: {
                "Accept": "application/json"
            }
        });
        const data = await res.json();

        if (!Array.isArray(data) || data.length === 0) {
            alert("لم يتم العثور على الموقع. جرّب اسم أقرب أو أوضح.");
            return;
        }

        const lat = Number(data[0].lat);
        const lng = Number(data[0].lon);

        if (Number.isNaN(lat) || Number.isNaN(lng)) {
            alert("تعذر قراءة إحداثيات الموقع");
            return;
        }

        if (mapPickerMap) {
            mapPickerMap.setView([lat, lng], 16);
        }
        setMapPickerPosition(lat, lng);
    } catch (e) {
        console.error("MAP_SEARCH_ERROR", e);
        alert("تعذر البحث حالياً، اختر الموقع يدوياً من الخريطة.");
    }
}

document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
        closeMapPicker();
    }

    if (event.key === "Enter") {
        const active = document.activeElement;
        if (active && active.id === "mapPickerSearch") {
            event.preventDefault();
            searchMapPickerLocation();
        }
    }
});

window.handleMapPickerBackdrop = handleMapPickerBackdrop;
window.centerMapPickerOnBrowserLocation = centerMapPickerOnBrowserLocation;
window.searchMapPickerLocation = searchMapPickerLocation;
window.setMapPickerLayer = setMapPickerLayer;
