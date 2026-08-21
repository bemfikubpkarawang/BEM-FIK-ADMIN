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

async function gh(path, options = {}) {
    const r = await fetch(`https://api.github.com${path}`, {
        ...options,

        headers: {
            Authorization: `Bearer ${token()}`,
            Accept: "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
            "Content-Type": "application/json",
            ...(options.headers || {})
        }
    });

    const d = await r.json();

    if (!r.ok) {
        throw new Error(d.message || "GitHub API error");
    }

    return d;
}

module.exports = async (req, res) => {
    // Cek login
    if (!valid(req)) {
        return res.status(401).json({
            error: "Belum login."
        });
    }

    // Ambil type dari URL atau body
    const type = req.query?.type || req.body?.type;

    // Cek jenis data
    if (!ALLOWED[type]) {
        return res.status(400).json({
            error: "Jenis data tidak valid."
        });
    }

    // Cek GitHub Token
    if (!token()) {
        return res.status(500).json({
            error: "GITHUB_TOKEN belum diatur di Vercel."
        });
    }

    try {
        const path = ALLOWED[type];

        // Ambil file dari GitHub
        const file = await gh(
            `/repos/${owner()}/${repo()}/contents/${path}?ref=main`
        );

        // =========================
        // GET DATA
        // =========================
        if (req.method === "GET") {
            const text = Buffer
                .from(file.content.replace(/\n/g, ""), "base64")
                .toString("utf8");

            return res.status(200).json({
                data: JSON.parse(text)
            });
        }

        // =========================
        // POST / SIMPAN DATA
        // =========================
        if (req.method === "POST") {
            if (!Array.isArray(req.body?.data)) {
                return res.status(400).json({
                    error: "Data harus berupa array."
                });
            }

            // Divisi hanya dibaca dari website utama
            if (type === "divisi") {
                return res.status(403).json({
                    error: "Data divisi hanya dibaca dari website utama."
                });
            }

            const content = Buffer
                .from(
                    JSON.stringify(req.body.data, null, 2) + "\n"
                )
                .toString("base64");

            // Update file di GitHub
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

            return res.status(200).json({
                ok: true,
                commit: updated.commit?.sha
            });
        }

        // Method selain GET / POST
        return res.status(405).json({
            error: "Method tidak diizinkan."
        });

    } catch (e) {
        return res.status(500).json({
            error: e.message
        });
    }
};