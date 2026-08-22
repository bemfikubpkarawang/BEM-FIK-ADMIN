const { valid } = require("./_auth");

const ALLOWED = {
    proker: "data/proker.json",
    informasi: "data/informasi.json",
    galeri: "data/galeri.json",
    divisi: "data/divisi.json"
};

const owner = () => {
    return process.env.GITHUB_OWNER || "bemfikubpkarawang";
};

const repo = () => {
    return process.env.GITHUB_REPO || "BEM-FIK";
};

const token = () => {
    return process.env.GITHUB_TOKEN;
};


// ==================================================
// GITHUB API
// ==================================================

async function gh(path, options = {}) {
    const response = await fetch(
        `https://api.github.com${path}`,
        {
            ...options,

            headers: {
                Authorization: `Bearer ${token()}`,
                Accept: "application/vnd.github+json",
                "X-GitHub-Api-Version": "2022-11-28",
                "Content-Type": "application/json",
                ...(options.headers || {})
            }
        }
    );

    let data = {};

    try {
        data = await response.json();
    } catch {
        data = {};
    }

    if (!response.ok) {
        const error = new Error(
            data.message || "GitHub API error"
        );

        error.status = response.status;
        error.githubData = data;

        throw error;
    }

    return data;
}


// ==================================================
// GET FILE DARI GITHUB
// ==================================================

async function getGithubFile(path) {
    return await gh(
        `/repos/${owner()}/${repo()}/contents/${path}?ref=main`
    );
}


// ==================================================
// BACA ISI JSON
// ==================================================

function parseGithubJson(file) {
    const text = Buffer
        .from(
            file.content.replace(/\n/g, ""),
            "base64"
        )
        .toString("utf8");

    return JSON.parse(text);
}


// ==================================================
// UPDATE FILE GITHUB
// ==================================================

async function updateGithubFile(
    path,
    data,
    type
) {
    const content = Buffer
        .from(
            JSON.stringify(data, null, 2) + "\n"
        )
        .toString("base64");


    // Coba maksimal 3 kali
    // untuk menghindari masalah SHA berubah
    for (let attempt = 1; attempt <= 3; attempt++) {

        try {
            // Ambil SHA TERBARU setiap percobaan
            const file = await getGithubFile(path);

            const updated = await gh(
                `/repos/${owner()}/${repo()}/contents/${path}`,
                {
                    method: "PUT",

                    body: JSON.stringify({
                        message: `Admin: update ${type}`,
                        content,
                        sha: file.sha,
                        branch: "main"
                    })
                }
            );

            return updated;

        } catch (error) {

            // Kalau SHA berubah,
            // coba ambil SHA terbaru lagi
            const isConflict =
                error.status === 409 ||
                String(error.message)
                    .toLowerCase()
                    .includes("sha") ||
                String(error.message)
                    .toLowerCase()
                    .includes("conflict");

            if (!isConflict || attempt === 3) {
                throw error;
            }

            // Tunggu sebentar sebelum mencoba lagi
            await new Promise(resolve => {
                setTimeout(resolve, 500);
            });
        }
    }
}


// ==================================================
// MAIN API
// ==================================================

module.exports = async (req, res) => {

    // ------------------------------------------------
    // CEK LOGIN
    // ------------------------------------------------

    if (!valid(req)) {
        return res.status(401).json({
            error: "Belum login."
        });
    }


    // ------------------------------------------------
    // AMBIL TYPE
    // ------------------------------------------------

    const type =
        req.query?.type ||
        req.body?.type;


    // ------------------------------------------------
    // CEK TYPE
    // ------------------------------------------------

    if (!ALLOWED[type]) {
        return res.status(400).json({
            error: "Jenis data tidak valid."
        });
    }


    // ------------------------------------------------
    // CEK TOKEN
    // ------------------------------------------------

    if (!token()) {
        return res.status(500).json({
            error: "GITHUB_TOKEN belum diatur di Vercel."
        });
    }


    try {

        const path = ALLOWED[type];


        // ==================================================
        // GET
        // ==================================================

        if (req.method === "GET") {

            const file =
                await getGithubFile(path);

            const data =
                parseGithubJson(file);

            return res.status(200).json({
                data
            });
        }


        // ==================================================
        // POST
        // ==================================================

        if (req.method === "POST") {

            // Pastikan data berupa array
            if (!Array.isArray(req.body?.data)) {
                return res.status(400).json({
                    error: "Data harus berupa array."
                });
            }


            // Divisi tidak boleh diedit dari admin
            if (type === "divisi") {
                return res.status(403).json({
                    error:
                        "Data divisi hanya dibaca dari website utama."
                });
            }


            // Data yang akan disimpan
            const data = req.body.data;


            // Update GitHub
            const updated =
                await updateGithubFile(
                    path,
                    data,
                    type
                );


            return res.status(200).json({
                ok: true,
                commit:
                    updated.commit?.sha || null
            });
        }


        // ==================================================
        // METHOD TIDAK DIIZINKAN
        // ==================================================

        return res.status(405).json({
            error: "Method tidak diizinkan."
        });

    } catch (error) {

        console.error(
            "API DATA ERROR:",
            error
        );

        return res.status(
            error.status || 500
        ).json({
            error:
                error.message ||
                "Terjadi kesalahan pada server.",
            status:
                error.status || 500
        });
    }
};