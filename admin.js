const state = {
    type: "dashboard",
    data: [],
    divisions: [],
    cache: {},
    editing: null,
    query: ""
};

const $ = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);

const esc = s =>
    String(s ?? "").replace(
        /[&<>"']/g,
        m => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        }[m])
    );

const slugify = s =>
    String(s || "")
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9\s-]/g, "")
        .replace(/\s+/g, "-")
        .replace(/-+/g, "-");

const statusLabel = s =>
    ({
        direncanakan: "Direncanakan",
        berjalan: "Sedang Berjalan",
        selesai: "Selesai"
    }[s] || s || "Direncanakan");


// ==================================================
// MESSAGE
// ==================================================

function msg(text, ok = false) {
    const el = $("#globalMsg");

    el.textContent = text;
    el.className = "msg global " + (ok ? "ok" : "error");

    clearTimeout(window.__msg);

    window.__msg = setTimeout(() => {
        el.textContent = "";
        el.className = "msg global";
    }, 5000);
}


// ==================================================
// API
// ==================================================

async function api(url, opt = {}) {
    const r = await fetch(url, {
        credentials: "include",
        ...opt
    });

    let d = {};

    try {
        d = await r.json();
    } catch {}

    if (!r.ok) {
        throw new Error(d.error || "Terjadi kesalahan");
    }

    return d;
}


// ==================================================
// VIEW / NAVIGATION
// ==================================================

function setView(tab) {
    state.type = tab;

    $$(".nav-item").forEach(x => {
        x.classList.toggle(
            "active",
            x.dataset.tab === tab
        );
    });

    $$(".tab-panel").forEach(x => {
        x.hidden = true;
    });

    $(`#${tab}Tab`).hidden = false;

    const titles = {
        dashboard: ["DASHBOARD", "Dashboard"],
        proker: ["PROGRAM KERJA", "Program Kerja"],
        informasi: ["KONTEN", "Berita & Informasi"],
        galeri: ["DOKUMENTASI", "Galeri"]
    };

    $("#pageEyebrow").textContent = titles[tab][0];
    $("#pageTitle").textContent = titles[tab][1];

    if (tab !== "dashboard") {
        load(tab);
    } else {
        updateStats();
    }
}


// ==================================================
// BOOT
// ==================================================

async function boot() {
    try {
        await api("/api/data?type=proker");

        $("#loginView").hidden = true;
        $("#appView").hidden = false;

        await Promise.all([
            load("proker"),
            load("informasi"),
            load("galeri"),
            loadDivisions()
        ]);

        updateStats();

    } catch {}
}


// ==================================================
// LOGIN
// ==================================================

$("#loginForm").addEventListener("submit", async e => {
    e.preventDefault();

    const m = $("#loginMsg");

    m.textContent = "Memeriksa...";
    m.className = "msg";

    try {
        await api("/api/login", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                password: $("#password").value
            })
        });

        $("#password").value = "";

        $("#loginView").hidden = true;
        $("#appView").hidden = false;

        await Promise.all([
            load("proker"),
            load("informasi"),
            load("galeri"),
            loadDivisions()
        ]);

        updateStats();

    } catch (err) {
        m.textContent = err.message;
        m.className = "msg error";
    }
});


// ==================================================
// PASSWORD
// ==================================================

$("#togglePassword").onclick = () => {
    const p = $("#password");

    p.type =
        p.type === "password"
            ? "text"
            : "password";
};


// ==================================================
// LOGOUT
// ==================================================

$("#logoutBtn").onclick = async () => {
    await api("/api/login", {
        method: "DELETE"
    });

    location.reload();
};


// ==================================================
// NAVIGATION EVENTS
// ==================================================

$$(".nav-item").forEach(b => {
    b.onclick = () => {
        setView(b.dataset.tab);
        $(".sidebar").classList.remove("open");
    };
});

$("#mobileMenu").onclick = () => {
    $(".sidebar").classList.toggle("open");
};

$$("[data-go]").forEach(b => {
    b.onclick = () => {
        setView(b.dataset.go);
    };
});


// ==================================================
// LOAD DATA
// ==================================================

async function loadDivisions() {
    try {
        const d = await api("/api/data?type=divisi");

        state.divisions = d.data || [];

    } catch {
        state.divisions = [];
    }
}

async function load(type) {
    if (type === "dashboard") {
        return;
    }

    const d = await api(
        "/api/data?type=" +
        encodeURIComponent(type)
    );

    state.cache[type] = d.data || [];
    state.data = state.cache[type];

    render(type);
}


// ==================================================
// STATISTICS
// ==================================================

function updateStats() {
    for (const [t, id] of [
        ["proker", "statProker"],
        ["informasi", "statInformasi"],
        ["galeri", "statGaleri"]
    ]) {
        $("#" + id).textContent =
            (state.cache[t] || []).length;
    }
}


// ==================================================
// SEARCH / FILTER
// ==================================================

function filtered() {
    const q = state.query
        .toLowerCase()
        .trim();

    if (!q) {
        return state.data;
    }

    return state.data.filter(x =>
        JSON.stringify(x)
            .toLowerCase()
            .includes(q)
    );
}


// ==================================================
// RENDER
// ==================================================

function render(type) {
    const panel = $("#" + type + "Tab");
    const list = filtered();

    const add =
        type === "proker"
            ? "+ Tambah Proker"
            : type === "informasi"
                ? "+ Tambah Berita"
                : "+ Tambah Galeri";

    const title =
        type === "proker"
            ? "Program Kerja"
            : type === "informasi"
                ? "Berita & Informasi"
                : "Galeri";

    panel.innerHTML = `
        <div class="toolbar">

            <div>
                <h2>
                    ${title}
                    <span class="muted">
                        (${state.data.length})
                    </span>
                </h2>
            </div>

            <div class="toolbar-right">

                <input
                    class="search"
                    id="searchBox"
                    placeholder="Cari..."
                    value="${esc(state.query)}"
                >

                <button
                    class="primary"
                    id="addBtn"
                >
                    ${add}
                </button>

            </div>

        </div>

        ${
            list.length
                ? `
                    <div class="grid">
                        ${list
                            .map(x =>
                                card(
                                    type,
                                    x,
                                    state.data.indexOf(x)
                                )
                            )
                            .join("")}
                    </div>
                `
                : `
                    <div class="empty">
                        Belum ada data yang cocok.
                    </div>
                `
        }
    `;

    $("#searchBox").oninput = e => {
        state.query = e.target.value;
        render(type);
    };

    $("#addBtn").onclick = () => {
        openForm(type);
    };
}


// ==================================================
// CARD
// ==================================================

function card(type, x, i) {

    if (type === "proker") {
        return `
            <article class="card">

                <h3>
                    ${esc(x.nama || "Tanpa nama")}
                </h3>

                <div class="meta">
                    ${esc(x.kategori || "")}
                    ·
                    ${esc(x.divisi || "BEM FIK")}
                </div>

                <div class="meta">
                    <b>
                        ${esc(
                            x.statusLabel ||
                            statusLabel(x.status)
                        )}
                    </b>

                    ${
                        x.periode
                            ? " · " + esc(x.periode)
                            : ""
                    }
                </div>

                <p>
                    ${esc(
                        (
                            x.deskripsi ||
                            x.deskripsi_lengkap ||
                            ""
                        ).slice(0, 170)
                    )}
                </p>

                ${actions(type, i)}

            </article>
        `;
    }

    if (type === "informasi") {
        return `
            <article class="card">

                ${
                    x.thumbnail
                        ? `
                            <img
                                class="thumb"
                                src="${esc(x.thumbnail)}"
                                onerror="this.style.display='none'"
                            >
                        `
                        : ""
                }

                <h3>
                    ${esc(x.judul || "Tanpa judul")}
                </h3>

                <div class="meta">
                    ${esc(x.kategori || "Berita")}
                    ·
                    ${esc(x.tanggal || "")}
                    ·
                    ${esc(x.status || "draft")}
                </div>

                <p>
                    ${esc(
                        (
                            x.ringkasan ||
                            x.deskripsi ||
                            ""
                        ).slice(0, 170)
                    )}
                </p>

                ${actions(type, i)}

            </article>
        `;
    }

    return `
        <article class="card">

            ${
                x.thumbnail
                    ? `
                        <img
                            class="thumb"
                            src="${esc(x.thumbnail)}"
                            onerror="this.style.display='none'"
                        >
                    `
                    : ""
            }

            <h3>
                ${esc(x.judul || "Tanpa judul")}
            </h3>

            <div class="meta">
                ${esc(x.kategori || "Dokumentasi")}
                ·
                ${esc(x.tanggal || "")}
            </div>

            <p>
                ${esc(
                    (x.deskripsi || "").slice(0, 170)
                )}
            </p>

            ${actions(type, i)}

        </article>
    `;
}


// ==================================================
// ACTION BUTTONS
// ==================================================

function actions(type, i) {
    return `
        <div class="actions">

            <button
                onclick="openForm('${type}', ${i})"
            >
                Edit
            </button>

            <button
                class="danger"
                onclick="removeItem('${type}', ${i})"
            >
                Hapus
            </button>

        </div>
    `;
}


// ==================================================
// FORM HELPERS
// ==================================================

function input(
    label,
    key,
    value = "",
    full = false,
    type = "text",
    extra = ""
) {
    return `
        <div class="field ${full ? "full" : ""}">

            <label>
                ${label}
            </label>

            <input
                id="f_${key}"
                type="${type}"
                value="${esc(value)}"
                ${extra}
            >

        </div>
    `;
}

function textarea(
    label,
    key,
    value = "",
    full = true
) {
    return `
        <div class="field ${full ? "full" : ""}">

            <label>
                ${label}
            </label>

            <textarea id="f_${key}">${esc(value)}</textarea>

        </div>
    `;
}

function select(
    label,
    key,
    value,
    opts,
    full = false
) {
    return `
        <div class="field ${full ? "full" : ""}">

            <label>
                ${label}
            </label>

            <select id="f_${key}">

                ${opts
                    .map(([v, t]) => `
                        <option
                            value="${esc(v)}"
                            ${
                                String(v) === String(value)
                                    ? "selected"
                                    : ""
                            }
                        >
                            ${esc(t)}
                        </option>
                    `)
                    .join("")}

            </select>

        </div>
    `;
}


// ==================================================
// DIVISION OPTIONS
// ==================================================

function divisionOptions(value) {
    const arr = state.divisions || [];

    if (!arr.length) {
        return [
            ["BEM FIK", "BEM FIK"],
            ["KOMINFO", "KOMINFO"],
            ["PSDM", "PSDM"],
            ["SOSPOL", "SOSPOL"],
            ["MINBA", "MINBA"]
        ];
    }

    return arr.map(d => {
        const v =
            d.nama ||
            d.name ||
            d.slug ||
            d.id;

        return [
            String(v),
            String(d.nama || d.name || v)
        ];
    });
}


// ==================================================
// UPLOAD FIELD
// ==================================================

function uploadField(
    key,
    label,
    current = ""
) {
    return `
        <div class="field full">

            <label>
                ${label}
            </label>

            <div class="file-row">

                <input
                    id="f_${key}"
                    value="${esc(current)}"
                    placeholder="Path atau URL gambar"
                >

                <input
                    id="file_${key}"
                    type="file"
                    accept="image/*"
                >

                <button
                    type="button"
                    class="secondary"
                    onclick="uploadImage('${key}')"
                >
                    Upload
                </button>

            </div>

            <small class="muted">
                Upload menyimpan gambar ke repository BEM-FIK.
            </small>

        </div>
    `;
}


// ==================================================
// OPEN FORM
// ==================================================

function openForm(type, index = null) {

    state.editing = index;

    const x =
        index === null
            ? {}
            : JSON.parse(
                JSON.stringify(state.data[index])
            );

    let body = "";


    // ------------------------------------------------
    // PROKER
    // ------------------------------------------------

    if (type === "proker") {
        body = `
            ${input("Nama Proker", "nama", x.nama)}

            ${input("Slug", "slug", x.slug)}

            ${input(
                "Icon Remix",
                "icon",
                x.icon || "ri-flag-line"
            )}

            ${select(
                "Kategori",
                "kategori",
                x.kategori || "Program Utama",
                [
                    ["Program Utama", "Program Utama"],
                    ["FIK Opportunity", "FIK Opportunity"],
                    ["Aspirasi FIK", "Aspirasi FIK"],
                    ["FIK Connect", "FIK Connect"]
                ]
            )}

            ${select(
                "Divisi",
                "divisi",
                x.divisi || "BEM FIK",
                divisionOptions(x.divisi)
            )}

            ${select(
                "Status",
                "status",
                x.status || "direncanakan",
                [
                    ["direncanakan", "Direncanakan"],
                    ["berjalan", "Sedang Berjalan"],
                    ["selesai", "Selesai"]
                ]
            )}

            ${input(
                "Periode",
                "periode",
                x.periode || "2026"
            )}

            ${uploadField(
                "gambar",
                "Gambar / path",
                x.gambar || ""
            )}

            ${textarea(
                "Deskripsi",
                "deskripsi",
                x.deskripsi
            )}

            ${textarea(
                "Tujuan",
                "tujuan",
                x.tujuan
            )}

            ${textarea(
                "Deskripsi Lengkap",
                "deskripsi_lengkap",
                x.deskripsi_lengkap
            )}

            ${textarea(
                "Sasaran (1 per baris)",
                "sasaran",
                (x.sasaran || []).join("\n")
            )}

            ${textarea(
                "Output (1 per baris)",
                "output",
                (x.output || []).join("\n")
            )}
        `;
    }


    // ------------------------------------------------
    // INFORMASI
    // ------------------------------------------------

    if (type === "informasi") {
        body = `
            ${input(
                "Judul",
                "judul",
                x.judul
            )}

            ${input(
                "Slug",
                "slug",
                x.slug
            )}

            ${select(
                "Kategori",
                "kategori",
                x.kategori || "Berita",
                [
                    ["Pengumuman", "Pengumuman"],
                    ["Kegiatan", "Kegiatan"],
                    ["Berita", "Berita"],
                    ["Prestasi", "Prestasi"],
                    ["Lainnya", "Lainnya"]
                ]
            )}

            ${input(
                "Tanggal",
                "tanggal",
                x.tanggal ||
                new Date()
                    .toISOString()
                    .slice(0, 10),
                false,
                "date"
            )}

            ${input(
                "Penulis",
                "penulis",
                x.penulis || "BEM FIK"
            )}

            ${select(
                "Status",
                "status",
                x.status || "publish",
                [
                    ["publish", "Publish"],
                    ["draft", "Draft"]
                ]
            )}

            ${uploadField(
                "thumbnail",
                "Thumbnail",
                x.thumbnail || ""
            )}

            ${uploadField(
                "gambar",
                "Gambar utama",
                Array.isArray(x.gambar)
                    ? x.gambar[0] || ""
                    : x.gambar || ""
            )}

            ${textarea(
                "Ringkasan",
                "ringkasan",
                x.ringkasan
            )}

            ${textarea(
                "Isi berita",
                "deskripsi",
                x.deskripsi
            )}

            ${input(
                "Tags (pisahkan koma)",
                "tags",
                (x.tags || []).join(", "),
                true
            )}
        `;
    }


    // ------------------------------------------------
    // GALERI
    // ------------------------------------------------

    if (type === "galeri") {
        body = `
            ${input(
                "Judul",
                "judul",
                x.judul
            )}

            ${select(
                "Kategori",
                "kategori",
                x.kategori || "Kegiatan",
                [
                    ["Kegiatan", "Kegiatan"],
                    ["Dokumentasi", "Dokumentasi"],
                    ["POM", "POM"],
                    ["PKKMB", "PKKMB"],
                    ["Lainnya", "Lainnya"]
                ]
            )}

            ${input(
                "Tanggal",
                "tanggal",
                x.tanggal ||
                new Date()
                    .toISOString()
                    .slice(0, 10),
                false,
                "date"
            )}

            ${uploadField(
                "thumbnail",
                "Thumbnail",
                x.thumbnail || ""
            )}

            ${textarea(
                "Daftar gambar (1 path/URL per baris)",
                "gambar",
                (
                    Array.isArray(x.gambar)
                        ? x.gambar
                        : []
                ).join("\n")
            )}

            ${textarea(
                "Deskripsi",
                "deskripsi",
                x.deskripsi
            )}
        `;
    }


    // ==================================================
    // MODAL
    // ==================================================

    const modal = document.createElement("div");

    modal.className = "modal";
    modal.id = "modal";

    modal.innerHTML = `
        <div class="modal-box">

            <div class="modal-head">

                <h2>
                    ${
                        index === null
                            ? "Tambah"
                            : "Edit"
                    }

                    ${
                        type === "proker"
                            ? "Proker"
                            : type === "informasi"
                                ? "Berita / Informasi"
                                : "Galeri"
                    }
                </h2>

                <button
                    class="secondary"
                    onclick="closeModal()"
                >
                    Tutup
                </button>

            </div>

            <div class="form-grid">
                ${body}
            </div>

            <div class="form-actions">

                <button
                    class="secondary"
                    onclick="closeModal()"
                >
                    Batal
                </button>

                <button
                    class="success"
                    onclick="saveItem('${type}')"
                >
                    Simpan perubahan
                </button>

            </div>

        </div>
    `;

    document.body.appendChild(modal);


    // Auto slug proker
    const name = $("#f_nama");

    // Auto slug informasi
    const judul = $("#f_judul");

    if (name) {
        name.oninput = () => {
            const s = $("#f_slug");

            if (
                s &&
                (!s.value || index === null)
            ) {
                s.value = slugify(name.value);
            }
        };
    }

    if (judul) {
        judul.oninput = () => {
            const s = $("#f_slug");

            if (
                s &&
                (!s.value || index === null)
            ) {
                s.value = slugify(judul.value);
            }
        };
    }
}


// ==================================================
// CLOSE MODAL
// ==================================================

function closeModal() {
    $("#modal")?.remove();
}


// ==================================================
// UPLOAD IMAGE
// ==================================================

async function uploadImage(key) {

    const file =
        $("#file_" + key)
            ?.files?.[0];

    if (!file) {
        return msg("Pilih gambar dulu.");
    }

    if (file.size > 5 * 1024 * 1024) {
        return msg(
            "Ukuran gambar maksimal 5 MB."
        );
    }

    const ext =
        (
            file.name
                .split(".")
                .pop() || "jpg"
        )
            .toLowerCase()
            .replace(
                /[^a-z0-9]/g,
                ""
            );

    const safe =
        slugify(
            file.name.replace(
                /\.[^.]+$/,
                ""
            )
        ) || "gambar";

    const path =
        `assets/images/admin/${Date.now()}-${safe}.${ext}`;

    const reader = new FileReader();

    reader.onload = async () => {

        try {
            msg("Mengupload gambar...");

            const d = await api(
                "/api/upload",
                {
                    method: "POST",
                    headers: {
                        "Content-Type":
                            "application/json"
                    },
                    body: JSON.stringify({
                        path,
                        content: reader.result,
                        mime: file.type
                    })
                }
            );

            $("#f_" + key).value = d.path;

            msg(
                "Gambar berhasil diupload.",
                true
            );

        } catch (e) {
            msg(e.message);
        }
    };

    reader.readAsDataURL(file);
}


// ==================================================
// SAVE ITEM
// ==================================================

async function saveItem(type) {

    let x =
        state.editing === null
            ? {}
            : {
                ...state.data[state.editing]
            };

    const val = k =>
        $("#f_" + k)?.value ?? "";


    // ------------------------------------------------
    // PROKER
    // ------------------------------------------------

    if (type === "proker") {

        Object.assign(x, {
            nama: val("nama"),

            slug:
                val("slug") ||
                slugify(val("nama")),

            icon:
                val("icon") ||
                "ri-flag-line",

            kategori: val("kategori"),

            divisi: val("divisi"),

            status: val("status"),

            statusLabel:
                statusLabel(val("status")),

            periode:
                val("periode") || "2026",

            gambar: val("gambar"),

            deskripsi:
                val("deskripsi"),

            tujuan:
                val("tujuan"),

            deskripsi_lengkap:
                val("deskripsi_lengkap"),

            sasaran:
                val("sasaran")
                    .split("\n")
                    .map(s => s.trim())
                    .filter(Boolean),

            output:
                val("output")
                    .split("\n")
                    .map(s => s.trim())
                    .filter(Boolean),

            galeri:
                x.galeri || []
        });
    }


    // ------------------------------------------------
    // INFORMASI
    // ------------------------------------------------

    if (type === "informasi") {

        Object.assign(x, {
            judul: val("judul"),

            slug:
                val("slug") ||
                slugify(val("judul")),

            kategori: val("kategori"),

            tanggal: val("tanggal"),

            penulis:
                val("penulis") ||
                "BEM FIK",

            thumbnail:
                val("thumbnail"),

            gambar:
                val("gambar")
                    ? [val("gambar")]
                    : [],

            ringkasan:
                val("ringkasan"),

            deskripsi:
                val("deskripsi"),

            tags:
                val("tags")
                    .split(",")
                    .map(s => s.trim())
                    .filter(Boolean),

            status:
                val("status")
        });
    }


    // ------------------------------------------------
    // GALERI
    // ------------------------------------------------

    if (type === "galeri") {

        Object.assign(x, {
            judul:
                val("judul"),

            kategori:
                val("kategori"),

            tanggal:
                val("tanggal"),

            thumbnail:
                val("thumbnail"),

            gambar:
                val("gambar")
                    .split("\n")
                    .map(s => s.trim())
                    .filter(Boolean),

            deskripsi:
                val("deskripsi")
        });
    }


    // ------------------------------------------------
    // ID
    // ------------------------------------------------

    if (state.editing === null) {
        x.id =
            Math.max(
                0,
                ...state.data.map(
                    a => Number(a.id) || 0
                )
            ) + 1;
    }

    if (
        type === "galeri" &&
        !x.thumbnail &&
        x.gambar?.[0]
    ) {
        x.thumbnail = x.gambar[0];
    }


    // ------------------------------------------------
    // NEXT DATA
    // ------------------------------------------------

    const next = [...state.data];

    if (state.editing === null) {
        next.push(x);
    } else {
        next[state.editing] = x;
    }


    // ------------------------------------------------
    // SAVE TO API
    // ------------------------------------------------

    try {

        await api(
            "/api/data",
            {
                method: "POST",

                headers: {
                    "Content-Type":
                        "application/json"
                },

                body: JSON.stringify({
                    type,
                    data: next
                })
            }
        );

        state.cache[type] = next;
        state.data = next;

        closeModal();

        render(type);

        updateStats();

        msg(
            "Berhasil disimpan. Perubahan sedang diproses oleh Vercel.",
            true
        );

    } catch (e) {
        msg(e.message);
    }
}


// ==================================================
// REMOVE ITEM
// ==================================================

async function removeItem(type, index) {

    if (
        !confirm(
            "Hapus data ini? Tindakan ini akan membuat commit baru di GitHub."
        )
    ) {
        return;
    }

    const next =
        state.data.filter(
            (_, i) => i !== index
        );

    try {

        await api(
            "/api/data",
            {
                method: "POST",

                headers: {
                    "Content-Type":
                        "application/json"
                },

                body: JSON.stringify({
                    type,
                    data: next
                })
            }
        );

        state.cache[type] = next;
        state.data = next;

        render(type);
        updateStats();

        msg(
            "Data berhasil dihapus.",
            true
        );

    } catch (e) {
        msg(e.message);
    }
}


// ==================================================
// START
// ==================================================

boot();
