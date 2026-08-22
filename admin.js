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


// ==================================================
// HELPER
// ==================================================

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

    function imageUrl(path) {
    if (!path) {
        return "";
    }

    if (
        path.startsWith("http://") ||
        path.startsWith("https://") ||
        path.startsWith("data:")
    ) {
        return path;
    }

    const cleanPath = path.replace(/^\/+/, "");

    return `https://raw.githubusercontent.com/bemfikubpkarawang/BEM-FIK/main/${cleanPath}`;
}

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

    if (!el) {
        return;
    }

    el.textContent = text;
    el.className =
        "msg global " + (ok ? "ok" : "error");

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
    const response = await fetch(url, {
        credentials: "include",
        ...opt
    });

    let data = {};

    try {
        data = await response.json();
    } catch {}

    if (!response.ok) {
        throw new Error(
            data.error || "Terjadi kesalahan"
        );
    }

    return data;
}


// ==================================================
// VIEW / NAVIGATION
// ==================================================

function setView(tab) {
    state.type = tab;

    $$(".nav-item").forEach(item => {
        item.classList.toggle(
            "active",
            item.dataset.tab === tab
        );
    });

    $$(".tab-panel").forEach(panel => {
        panel.hidden = true;
    });

    const target = $(`#${tab}Tab`);

    if (target) {
        target.hidden = false;
    }

    const titles = {
        dashboard: [
            "DASHBOARD",
            "Dashboard"
        ],

        proker: [
            "PROGRAM KERJA",
            "Program Kerja"
        ],

        informasi: [
            "KONTEN",
            "Berita & Informasi"
        ],

        galeri: [
            "DOKUMENTASI",
            "Galeri"
        ]
    };

    if (titles[tab]) {
        $("#pageEyebrow").textContent =
            titles[tab][0];

        $("#pageTitle").textContent =
            titles[tab][1];
    }

    state.query = "";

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
        await api(
            "/api/data?type=proker"
        );

        $("#loginView").hidden = true;
        $("#appView").hidden = false;

        await Promise.all([
            load("proker"),
            load("informasi"),
            load("galeri"),
            loadDivisions()
        ]);

        updateStats();

    } catch (error) {
        console.error(
            "Boot error:",
            error
        );
    }
}


// ==================================================
// LOGIN
// ==================================================

$("#loginForm").addEventListener(
    "submit",
    async e => {
        e.preventDefault();

        const message = $("#loginMsg");

        message.textContent =
            "Memeriksa...";

        message.className = "msg";

        try {
            await api(
                "/api/login",
                {
                    method: "POST",

                    headers: {
                        "Content-Type":
                            "application/json"
                    },

                    body: JSON.stringify({
                        password:
                            $("#password").value
                    })
                }
            );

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

        } catch (error) {
            message.textContent =
                error.message;

            message.className =
                "msg error";
        }
    }
);


// ==================================================
// PASSWORD
// ==================================================

$("#togglePassword").onclick = () => {
    const password =
        $("#password");

    password.type =
        password.type === "password"
            ? "text"
            : "password";
};


// ==================================================
// LOGOUT
// ==================================================

$("#logoutBtn").onclick = async () => {
    try {
        await api(
            "/api/login",
            {
                method: "DELETE"
            }
        );

        location.reload();

    } catch (error) {
        msg(error.message);
    }
};


// ==================================================
// NAVIGATION EVENTS
// ==================================================

$$(".nav-item").forEach(button => {
    button.onclick = () => {
        setView(button.dataset.tab);

        $(".sidebar")
            ?.classList
            .remove("open");
    };
});

$("#mobileMenu").onclick = () => {
    $(".sidebar")
        ?.classList
        .toggle("open");
};

$$("[data-go]").forEach(button => {
    button.onclick = () => {
        setView(button.dataset.go);
    };
});


// ==================================================
// LOAD DATA
// ==================================================

async function loadDivisions() {
    try {
        const response =
            await api(
                "/api/data?type=divisi"
            );

        state.divisions =
            response.data || [];

    } catch (error) {
        console.error(
            "Load divisions error:",
            error
        );

        state.divisions = [];
    }
}


async function load(type) {
    if (type === "dashboard") {
        return;
    }

    try {
        const response =
            await api(
                "/api/data?type=" +
                encodeURIComponent(type)
            );

        state.cache[type] =
            response.data || [];

        state.data =
            state.cache[type];

        render(type);

    } catch (error) {
        console.error(
            `Load ${type} error:`,
            error
        );

        state.cache[type] = [];
        state.data = [];

        render(type);

        msg(error.message);
    }
}


// ==================================================
// STATISTICS
// ==================================================

function updateStats() {
    for (const [type, id] of [
        ["proker", "statProker"],
        ["informasi", "statInformasi"],
        ["galeri", "statGaleri"]
    ]) {
        const element = $("#" + id);

        if (element) {
            element.textContent =
                (state.cache[type] || [])
                    .length;
        }
    }
}


// ==================================================
// SEARCH
// ==================================================

function filtered() {
    const query =
        state.query
            .toLowerCase()
            .trim();

    if (!query) {
        return state.data;
    }

    return state.data.filter(item =>
        JSON.stringify(item)
            .toLowerCase()
            .includes(query)
    );
}


// ==================================================
// RENDER
// ==================================================

function render(type) {
    const panel =
        $("#" + type + "Tab");

    if (!panel) {
        return;
    }

    const list = filtered();

    let title = "";
    let addText = "";

    if (type === "proker") {
        title = "Program Kerja";
        addText = "+ Tambah Proker";
    }

    if (type === "informasi") {
        title = "Berita & Informasi";
        addText = "+ Tambah Berita";
    }

    if (type === "galeri") {
        title = "Galeri";
        addText = "+ Tambah Galeri";
    }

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
                    id="searchBox-${type}"
                    placeholder="Cari..."
                    value="${esc(state.query)}"
                >

                <button
                    class="primary"
                    type="button"
                    id="addBtn-${type}"
                >
                    ${addText}
                </button>

            </div>

        </div>

        ${
            list.length
                ? `
                    <div class="grid">
                        ${list
                            .map(item =>
                                card(
                                    type,
                                    item,
                                    state.data.indexOf(
                                        item
                                    )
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


    // SEARCH KHUSUS PANEL INI
    const searchBox =
        panel.querySelector(
            `#searchBox-${type}`
        );

    if (searchBox) {
        searchBox.oninput = event => {
            state.query =
                event.target.value;

            render(type);
        };
    }


    // BUTTON KHUSUS PANEL INI
    const addButton =
        panel.querySelector(
            `#addBtn-${type}`
        );

    if (addButton) {
        addButton.onclick = () => {
            openForm(type);
        };
    }
}


// ==================================================
// CARD
// ==================================================

function card(type, x, index) {

    if (type === "proker") {
        return `
            <article class="card">

                <h3>
                    ${esc(
                        x.nama ||
                        "Tanpa nama"
                    )}
                </h3>

                <div class="meta">
                    ${esc(
                        x.kategori || ""
                    )}

                    ·

                    ${esc(
                        x.divisi ||
                        "BEM FIK"
                    )}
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
                            ? " · " +
                              esc(
                                  x.periode
                              )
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

                ${actions(type, index)}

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
                                src="${esc(
                                    imageUrl(x.thumbnail)
                                )}"
                                onerror="
                                    this.style.display='none'
                                "
                            >
                        `
                        : ""
                }

                <h3>
                    ${esc(
                        x.judul ||
                        "Tanpa judul"
                    )}
                </h3>

                <div class="meta">
                    ${esc(
                        x.kategori ||
                        "Berita"
                    )}

                    ·

                    ${esc(
                        x.tanggal || ""
                    )}

                    ·

                    ${esc(
                        x.status ||
                        "draft"
                    )}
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

                ${actions(type, index)}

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
                            src="${esc(
                                imageUrl(x.thumbnail)
                            )}"
                            onerror="
                                this.style.display='none'
                            "
                        >
                    `
                    : ""
            }

            <h3>
                ${esc(
                    x.judul ||
                    "Tanpa judul"
                )}
            </h3>

            <div class="meta">
                ${esc(
                    x.kategori ||
                    "Dokumentasi"
                )}

                ·

                ${esc(
                    x.tanggal || ""
                )}
            </div>

            <p>
                ${esc(
                    (
                        x.deskripsi ||
                        ""
                    ).slice(0, 170)
                )}
            </p>

            <div class="meta">
                ${
                    Array.isArray(x.gambar)
                        ? `${x.gambar.length} foto`
                        : "0 foto"
                }
            </div>

            ${actions(type, index)}

        </article>
    `;
}


// ==================================================
// ACTION BUTTONS
// ==================================================

function actions(type, index) {
    return `
        <div class="actions">

            <button
                type="button"
                onclick="openForm('${type}', ${index})"
            >
                Edit
            </button>

            <button
                type="button"
                class="danger"
                onclick="removeItem('${type}', ${index})"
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

            <textarea id="f_${key}">${esc(
                value
            )}</textarea>

        </div>
    `;
}


function select(
    label,
    key,
    value,
    options,
    full = false
) {
    return `
        <div class="field ${full ? "full" : ""}">

            <label>
                ${label}
            </label>

            <select id="f_${key}">

                ${options
                    .map(([v, t]) => `
                        <option
                            value="${esc(v)}"
                            ${
                                String(v) ===
                                String(value)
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

function divisionOptions() {
    const divisions =
        state.divisions || [];

    if (!divisions.length) {
        return [
            ["BEM FIK", "BEM FIK"],
            ["KOMINFO", "KOMINFO"],
            ["PSDM", "PSDM"],
            ["SOSPOL", "SOSPOL"],
            ["MINBA", "MINBA"]
        ];
    }

    return divisions.map(division => {

        const value =
            division.nama ||
            division.name ||
            division.slug ||
            division.id;

        return [
            String(value),
            String(
                division.nama ||
                division.name ||
                value
            )
        ];
    });
}


// ==================================================
// SINGLE IMAGE UPLOAD FIELD
// ==================================================

function uploadField(
    key,
    label,
    current = "",
    help = "Upload menyimpan gambar ke repository BEM-FIK."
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
                ${help}
            </small>

        </div>
    `;
}


// ==================================================
// OPEN FORM
// ==================================================

function openForm(
    type,
    index = null
) {
    state.editing = index;

    const x =
        index === null
            ? {}
            : JSON.parse(
                JSON.stringify(
                    state.data[index]
                )
            );

    let body = "";


    // ==================================================
    // PROKER FORM
    // ==================================================

    if (type === "proker") {

        body = `
            ${input(
                "Nama Proker",
                "nama",
                x.nama
            )}

            ${input(
                "Slug",
                "slug",
                x.slug
            )}

            ${input(
                "Icon Remix",
                "icon",
                x.icon ||
                "ri-flag-line"
            )}

            ${select(
                "Kategori",
                "kategori",
                x.kategori ||
                "Program Utama",
                [
                    [
                        "Program Utama",
                        "Program Utama"
                    ],
                    [
                        "FIK Opportunity",
                        "FIK Opportunity"
                    ],
                    [
                        "Aspirasi FIK",
                        "Aspirasi FIK"
                    ],
                    [
                        "FIK Connect",
                        "FIK Connect"
                    ]
                ]
            )}

            ${select(
                "Divisi",
                "divisi",
                x.divisi ||
                "BEM FIK",
                divisionOptions()
            )}

            ${select(
                "Status",
                "status",
                x.status ||
                "direncanakan",
                [
                    [
                        "direncanakan",
                        "Direncanakan"
                    ],
                    [
                        "berjalan",
                        "Sedang Berjalan"
                    ],
                    [
                        "selesai",
                        "Selesai"
                    ]
                ]
            )}

            ${input(
                "Periode",
                "periode",
                x.periode ||
                "2026"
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
                (
                    x.sasaran || []
                ).join("\n")
            )}

            ${textarea(
                "Output (1 per baris)",
                "output",
                (
                    x.output || []
                ).join("\n")
            )}
        `;
    }


    // ==================================================
    // INFORMASI FORM
    // ==================================================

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
                x.kategori ||
                "Berita",
                [
                    [
                        "Pengumuman",
                        "Pengumuman"
                    ],
                    [
                        "Kegiatan",
                        "Kegiatan"
                    ],
                    [
                        "Berita",
                        "Berita"
                    ],
                    [
                        "Prestasi",
                        "Prestasi"
                    ],
                    [
                        "Lainnya",
                        "Lainnya"
                    ]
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
                x.penulis ||
                "BEM FIK"
            )}

            ${select(
                "Status",
                "status",
                x.status ||
                "publish",
                [
                    [
                        "publish",
                        "Publish"
                    ],
                    [
                        "draft",
                        "Draft"
                    ]
                ]
            )}

            ${uploadField(
                "thumbnail",
                "Foto Sampul Berita",
                x.thumbnail || "",
                "Pilih satu foto sebagai sampul berita."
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
                (
                    x.tags || []
                ).join(", "),
                true
            )}
        `;
    }


    // ==================================================
    // GALERI FORM
    // ==================================================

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
            "Foto Sampul Galeri",
            x.thumbnail || "",
            "Opsional. Jika kosong, foto pertama otomatis menjadi sampul."
        )}

        <div class="field full">

            <label>
                Foto Galeri
            </label>

            <input
                id="file_galeri"
                type="file"
                accept="image/*"
                multiple
            >

            <small class="muted">
                Pilih banyak foto sekaligus.
                Jumlah foto tidak dibatasi.
                Maksimal 5 MB per foto.
            </small>

            <div
                id="galleryPreview"
                class="gallery-upload-preview"
            ></div>

        </div>

        <div class="field full">

            <label>
                Path / URL Foto
            </label>

            <textarea
                id="f_gambar"
                placeholder="Satu path/URL per baris"
            >${esc(
                Array.isArray(x.gambar)
                    ? x.gambar.join("\n")
                    : ""
            )}</textarea>

            <small class="muted">
                Foto yang berhasil diupload
                akan otomatis masuk ke daftar.
            </small>

        </div>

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

    const modal =
        document.createElement("div");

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
                    type="button"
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
                    type="button"
                    class="secondary"
                    onclick="closeModal()"
                >
                    Batal
                </button>

                <button
                    type="button"
                    class="success"
                    onclick="saveItem('${type}')"
                >
                    Simpan perubahan
                </button>

            </div>

        </div>
    `;

    document.body.appendChild(modal);


    // ==================================================
    // AUTO SLUG
    // ==================================================

    const name =
        $("#f_nama");

    const judul =
        $("#f_judul");

    if (name) {
        name.oninput = () => {

            const slug =
                $("#f_slug");

            if (
                slug &&
                (
                    !slug.value ||
                    index === null
                )
            ) {
                slug.value =
                    slugify(
                        name.value
                    );
            }
        };
    }

    if (judul) {
        judul.oninput = () => {

            const slug =
                $("#f_slug");

            if (
                slug &&
                (
                    !slug.value ||
                    index === null
                )
            ) {
                slug.value =
                    slugify(
                        judul.value
                    );
            }
        };
    }


    // ==================================================
    // GALERI MULTI UPLOAD
    // ==================================================

    if (type === "galeri") {
        setupGalleryUpload(x);
    }
}


// ==================================================
// GALERI UPLOAD SETUP
// ==================================================

function setupGalleryUpload(data) {

    const input =
        $("#file_galeri");

    const preview =
        $("#galleryPreview");

    const textarea =
        $("#f_gambar");

    if (!input || !preview || !textarea) {
        return;
    }


    // Data foto yang sudah ada
    const galleryFiles = [];

    if (Array.isArray(data.gambar)) {
        data.gambar.forEach(path => {
            galleryFiles.push({
                path,
                uploaded: true
            });
        });
    }


    function renderGalleryPreview() {

        preview.innerHTML = "";

        galleryFiles.forEach(
            (item, index) => {

                const box =
                    document.createElement(
                        "div"
                    );

                box.className =
                    "gallery-upload-item";

                box.innerHTML = `
                    <div class="gallery-upload-image">

                        <img
                            src="${esc(item.path)}"
                            onerror="
                                this.style.display='none'
                            "
                        >

                    </div>

                    <div class="gallery-upload-name">
                        ${esc(
                            item.path
                                .split("/")
                                .pop()
                        )}
                    </div>

                    <button
                        type="button"
                        class="danger"
                        data-gallery-index="${index}"
                    >
                        Hapus
                    </button>
                `;

                const removeButton =
                    box.querySelector(
                        "[data-gallery-index]"
                    );

                removeButton.onclick =
                    () => {

                        galleryFiles.splice(
                            index,
                            1
                        );

                        syncGalleryTextarea();
                        renderGalleryPreview();
                    };

                preview.appendChild(box);
            }
        );
    }


    function syncGalleryTextarea() {

        textarea.value =
            galleryFiles
                .map(item => item.path)
                .filter(Boolean)
                .join("\n");
    }


    input.onchange = async event => {

        const files =
            Array.from(
                event.target.files || []
            );

        if (!files.length) {
            return;
        }


        input.disabled = true;

        try {

            for (const file of files) {

                if (
                    file.size >
                    5 * 1024 * 1024
                ) {
                    msg(
                        `${file.name} lebih dari 5 MB. Foto dilewati.`
                    );

                    continue;
                }

                msg(
                    `Mengupload ${file.name}...`
                );

                try {

                    const path =
                        await uploadGalleryFile(
                            file
                        );

                    galleryFiles.push({
                        path,
                        uploaded: true
                    });

                    syncGalleryTextarea();
                    renderGalleryPreview();

                } catch (error) {

                    msg(
                        `Gagal upload ${file.name}: ${error.message}`
                    );
                }
            }

            msg(
                `${files.length} foto selesai diproses.`,
                true
            );

        } finally {
            input.disabled = false;

            // Reset input supaya file yang sama
            // bisa dipilih lagi.
            input.value = "";
        }
    };


    textarea.oninput = () => {

        const paths =
            textarea.value
                .split("\n")
                .map(path => path.trim())
                .filter(Boolean);

        galleryFiles.length = 0;

        paths.forEach(path => {
            galleryFiles.push({
                path,
                uploaded: true
            });
        });

        renderGalleryPreview();
    };


    renderGalleryPreview();
}


// ==================================================
// UPLOAD SATU FILE GALERI
// ==================================================

async function uploadGalleryFile(file) {

    const extension =
        (
            file.name
                .split(".")
                .pop() ||
            "jpg"
        )
            .toLowerCase()
            .replace(
                /[^a-z0-9]/g,
                ""
            );

    const safeName =
        slugify(
            file.name.replace(
                /\.[^.]+$/,
                ""
            )
        ) || "foto";

    const path =
        `assets/images/admin/${Date.now()}-${Math.random()
            .toString(36)
            .slice(2, 8)}-${safeName}.${extension}`;


    const reader =
        new FileReader();


    const content =
        await new Promise(
            (resolve, reject) => {

                reader.onload = () => {
                    resolve(
                        reader.result
                    );
                };

                reader.onerror = () => {
                    reject(
                        new Error(
                            "Gagal membaca file."
                        )
                    );
                };

                reader.readAsDataURL(file);
            }
        );


    const response =
        await api(
            "/api/upload",
            {
                method: "POST",

                headers: {
                    "Content-Type":
                        "application/json"
                },

                body: JSON.stringify({
                    path,
                    content,
                    mime: file.type
                })
            }
        );


    return response.path;
}


// ==================================================
// CLOSE MODAL
// ==================================================

function closeModal() {
    $("#modal")?.remove();
}


// ==================================================
// SINGLE IMAGE UPLOAD
// ==================================================

async function uploadImage(key) {
    const file = $("#file_" + key)?.files?.[0];

    if (!file) {
        return msg("Pilih gambar dulu.");
    }

    if (file.size > 5 * 1024 * 1024) {
        return msg("Ukuran gambar maksimal 5 MB.");
    }

    try {
        msg("Mengupload gambar...");

        const path = await uploadSingleImage(file);

        const field = $("#f_" + key);

        if (field) {
            field.value = path;
        }

        msg("Gambar berhasil diupload.", true);

    } catch (e) {
        msg(e.message);
    }
}


async function uploadSingleImage(file) {
    if (file.size > 5 * 1024 * 1024) {
        throw new Error(
            `Ukuran ${file.name} lebih dari 5 MB.`
        );
    }

    const ext =
        (
            file.name.split(".").pop() || "jpg"
        )
            .toLowerCase()
            .replace(/[^a-z0-9]/g, "");

    const safe =
        slugify(
            file.name.replace(
                /\.[^.]+$/,
                ""
            )
        ) || "gambar";

    const path =
        `assets/images/admin/${Date.now()}-${Math.random()
            .toString(36)
            .slice(2, 8)}-${safe}.${ext}`;

    const reader = new FileReader();

    return new Promise((resolve, reject) => {
        reader.onload = async () => {
            try {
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

                resolve(d.path);

            } catch (e) {
                reject(e);
            }
        };

        reader.onerror = () => {
            reject(
                new Error(
                    `Gagal membaca ${file.name}.`
                )
            );
        };

        reader.readAsDataURL(file);
    });
}


async function uploadGalleryImages() {
    const input = $("#file_gambar");

    if (!input || !input.files.length) {
        return msg("Pilih foto galeri dulu.");
    }

    const files = Array.from(input.files);

    const field = $("#f_gambar");

    if (!field) {
        return msg("Kolom foto galeri tidak ditemukan.");
    }

    const existing = field.value
        .split("\n")
        .map(s => s.trim())
        .filter(Boolean);

    const uploaded = [];

    try {
        msg(
            `Mengupload ${files.length} foto...`
        );

        for (let i = 0; i < files.length; i++) {
            const file = files[i];

            msg(
                `Mengupload foto ${i + 1} dari ${files.length}...`
            );

            const path =
                await uploadSingleImage(file);

            uploaded.push(path);
        }

        const allImages = [
            ...existing,
            ...uploaded
        ];

        field.value = allImages.join("\n");

        input.value = "";

        msg(
            `${uploaded.length} foto berhasil diupload.`,
            true
        );

    } catch (e) {
        msg(e.message);
    }
}

// ==================================================
// SAVE ITEM
// ==================================================

async function saveItem(type) {

    let item =
        state.editing === null
            ? {}
            : {
                ...state.data[
                    state.editing
                ]
            };


    const val = key =>
        $("#f_" + key)?.value ?? "";


    // ==================================================
    // PROKER
    // ==================================================

    if (type === "proker") {

        Object.assign(item, {

            nama:
                val("nama"),

            slug:
                val("slug") ||
                slugify(
                    val("nama")
                ),

            icon:
                val("icon") ||
                "ri-flag-line",

            kategori:
                val("kategori"),

            divisi:
                val("divisi"),

            status:
                val("status"),

            statusLabel:
                statusLabel(
                    val("status")
                ),

            periode:
                val("periode") ||
                "2026",

            gambar:
                val("gambar"),

            deskripsi:
                val("deskripsi"),

            tujuan:
                val("tujuan"),

            deskripsi_lengkap:
                val(
                    "deskripsi_lengkap"
                ),

            sasaran:
                val("sasaran")
                    .split("\n")
                    .map(s =>
                        s.trim()
                    )
                    .filter(Boolean),

            output:
                val("output")
                    .split("\n")
                    .map(s =>
                        s.trim()
                    )
                    .filter(Boolean),

            galeri:
                item.galeri || []
        });
    }


    // ==================================================
    // INFORMASI
    // ==================================================

    if (type === "informasi") {

        const thumbnail =
            val("thumbnail");

        Object.assign(item, {

            judul:
                val("judul"),

            slug:
                val("slug") ||
                slugify(
                    val("judul")
                ),

            kategori:
                val("kategori"),

            tanggal:
                val("tanggal"),

            penulis:
                val("penulis") ||
                "BEM FIK",

            status:
                val("status"),

            thumbnail,

            ringkasan:
                val("ringkasan"),

            deskripsi:
                val("deskripsi"),

            tags:
                val("tags")
                    .split(",")
                    .map(s =>
                        s.trim()
                    )
                    .filter(Boolean)
        });


        // Tetap pertahankan gambar lama
        // kalau struktur data lama memilikinya.
        if (Array.isArray(item.gambar)) {
            item.gambar =
                item.gambar;
        }
    }


// ==================================================
// GALERI
// ==================================================

if (type === "galeri") {

    const galleryPaths =
        val("gambar")
            .split("\n")
            .map(path => path.trim())
            .filter(Boolean);

    const thumbnail =
        val("thumbnail").trim();

    Object.assign(item, {

        judul:
            val("judul").trim(),

        kategori:
            val("kategori"),

        tanggal:
            val("tanggal"),

        thumbnail:
            thumbnail ||
            galleryPaths[0] ||
            "",

        gambar:
            galleryPaths,

        deskripsi:
            val("deskripsi")
    });
}


    // ==================================================
    // ID
    // ==================================================

    if (state.editing === null) {

        item.id =
            Math.max(
                0,
                ...state.data.map(
                    data =>
                        Number(data.id) ||
                        0
                )
            ) + 1;
    }


    // ==================================================
    // NEXT DATA
    // ==================================================

    const next =
        [...state.data];


    if (state.editing === null) {
        next.push(item);
    } else {
        next[state.editing] =
            item;
    }


    // ==================================================
    // SAVE TO API
    // ==================================================

    try {

        msg(
            "Menyimpan data..."
        );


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


        state.cache[type] =
            next;

        state.data =
            next;


        closeModal();

        render(type);

        updateStats();


        msg(
            "Berhasil disimpan. Perubahan sedang diproses oleh Vercel.",
            true
        );

    } catch (error) {

        console.error(
            "Save error:",
            error
        );

        msg(
            error.message
        );
    }
}


// ==================================================
// REMOVE ITEM
// ==================================================

async function removeItem(
    type,
    index
) {

    if (
        !confirm(
            "Hapus data ini? Tindakan ini akan membuat commit baru di GitHub."
        )
    ) {
        return;
    }


    const next =
        state.data.filter(
            (_, i) =>
                i !== index
        );


    try {

        msg(
            "Menghapus data..."
        );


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


        state.cache[type] =
            next;

        state.data =
            next;


        render(type);

        updateStats();


        msg(
            "Data berhasil dihapus.",
            true
        );

    } catch (error) {

        console.error(
            "Delete error:",
            error
        );

        msg(
            error.message
        );
    }
}


// ==================================================
// START
// ==================================================

boot();