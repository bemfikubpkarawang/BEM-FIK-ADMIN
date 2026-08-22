const { valid } = require("./_auth");


// ==================================================
// GITHUB CONFIG
// ==================================================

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
                Authorization:
                    `Bearer ${token()}`,

                Accept:
                    "application/vnd.github+json",

                "X-GitHub-Api-Version":
                    "2022-11-28",

                "Content-Type":
                    "application/json",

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
        throw new Error(
            data.message ||
            "GitHub API error"
        );
    }

    return data;
}


// ==================================================
// UPLOAD IMAGE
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
    // CEK METHOD
    // ------------------------------------------------

    if (req.method !== "POST") {
        return res.status(405).json({
            error: "Method tidak diizinkan."
        });
    }


    // ------------------------------------------------
    // CEK TOKEN
    // ------------------------------------------------

    if (!token()) {
        return res.status(500).json({
            error:
                "GITHUB_TOKEN belum diatur di Vercel."
        });
    }


    // ------------------------------------------------
    // AMBIL DATA
    // ------------------------------------------------

    const {
        path,
        content,
        mime
    } = req.body || {};


    // ------------------------------------------------
    // VALIDASI DATA
    // ------------------------------------------------

    if (!path || !content) {
        return res.status(400).json({
            error: "File tidak lengkap."
        });
    }


    // ------------------------------------------------
    // VALIDASI PATH
    // ------------------------------------------------

    if (
        !/^assets\/images\/admin\/[A-Za-z0-9._/-]+$/
            .test(path)
    ) {
        return res.status(400).json({
            error: "Path gambar tidak valid."
        });
    }


    // ------------------------------------------------
    // VALIDASI FORMAT GAMBAR
    // ------------------------------------------------

    if (
        !/^data:image\/[a-zA-Z0-9.+-]+;base64,/
            .test(content)
    ) {
        return res.status(400).json({
            error: "Format gambar tidak valid."
        });
    }


    try {

        // ------------------------------------------------
        // CEK APAKAH FILE SUDAH ADA
        // ------------------------------------------------

        let sha = null;

        try {
            const existing =
                await gh(
                    `/repos/${owner()}/${repo()}/contents/${path}?ref=main`
                );

            sha = existing.sha;

        } catch {
            // File belum ada, jadi tidak perlu SHA.
        }


        // ------------------------------------------------
        // SIAPKAN CONTENT
        // ------------------------------------------------

        const cleanContent =
            content
                .replace(
                    /^data:[^;]+;base64,/,
                    ""
                )
                .replace(/\s/g, "");


        // ------------------------------------------------
        // BODY GITHUB
        // ------------------------------------------------

        const body = {
            message:
                `Admin: upload ${path.split("/").pop()}`,

            content: cleanContent,

            branch: "main"
        };


        // Kalau file sudah ada,
        // gunakan SHA untuk update.
        if (sha) {
            body.sha = sha;
        }


        // ------------------------------------------------
        // UPLOAD KE GITHUB
        // ------------------------------------------------

        const result =
            await gh(
                `/repos/${owner()}/${repo()}/contents/${path}`,
                {
                    method: "PUT",

                    body: JSON.stringify(body)
                }
            );


        // ------------------------------------------------
        // RESPONSE
        // ------------------------------------------------

        return res.status(200).json({
            ok: true,
            path,
            commit:
                result.commit?.sha || null,
            mime
        });

    } catch (error) {

        console.error(
            "UPLOAD ERROR:",
            error
        );

        return res.status(500).json({
            error:
                error.message ||
                "Gagal mengupload gambar."
        });
    }
};