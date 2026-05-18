const express = require("express");
const axios = require("axios");
const cors = require("cors");

const app = express();

app.use(cors());
app.use(express.json());

// URL PANEL PTERODACTYL KAMU
const PANEL_URL = "https://oline.jkt48-private.com";

// APPLICATION API KEY (Pastikan Token Ini Aktif & Valid di Panel Admin)
const API_KEY = "ptla_yqYxwwFRO1tZVYfMbcZZwqlekBQfFXrZ54T4tIkgXnb";

// =========================
// HOME TEST BACKEND
// =========================
app.get("/", (req, res) => {
  res.send("Backend Cyra Store Aktif!");
});

// =========================
// CREATE PANEL & SERVER
// =========================
app.post("/create-panel", async (req, res) => {
  try {
    const { username, ram } = req.body;

    // VALIDASI INPUT DARI WEB
    if (!username || ram === undefined) {
      return res.status(400).json({
        success: false,
        error: "Username dan RAM wajib diisi"
      });
    }

    // PASSWORD OTOMATIS (Ditambah simbol agar lolos validasi keamanan Pterodactyl)
    const password = username + "123*"; 

    // =========================
    // 1. PROSES CREATE USER
    // =========================
    const userRes = await axios.post(
      `${PANEL_URL}/api/application/users`,
      {
        email: `${username}@gmail.com`,
        username: username.toLowerCase().replace(/\s+/g, ""), // Mengubah ke huruf kecil & hapus spasi
        first_name: username,
        last_name: "Store",
        password: password
      },
      {
        headers: {
          Authorization: `Bearer ${API_KEY}`,
          Accept: "Application/vnd.pterodactyl.v1+json",
          "Content-Type": "application/json",
          "User-Agent": "Mozilla/5.0"
        }
      }
    );

    const userId = userRes.data.attributes.id;

    // =========================
    // 2. OTOMATIS CARI PORT KOSONG DI NODE 1
    // =========================
    const nodeAllocations = await axios.get(
      `${PANEL_URL}/api/application/nodes/1/allocations`,
      {
        headers: {
          Authorization: `Bearer ${API_KEY}`,
          Accept: "Application/vnd.pterodactyl.v1+json"
        }
      }
    );

    // Filter mencari alokasi port yang status assigned-nya masih false (belum terpakai)
    const availableAllocation = nodeAllocations.data.data.find(
      (alloc) => alloc.attributes.assigned === false
    );

    if (!availableAllocation) {
      return res.status(400).json({
        success: false,
        error: "Slot port di Node 1 penuh! Silakan tambah alokasi port baru di Admin Panel Pterodactyl."
      });
    }

    const allocationId = availableAllocation.attributes.id;

    // LOGIKA LIMITASI RAM
    let ramLimit = Number(ram);
    if (ramLimit === 0) {
      ramLimit = 0; // Jika panel mengizinkan unlimited, biarkan 0. Jika ditolak, set ke angka aman seperti 16384
    }

    // =========================
    // 3. PROSES CREATE SERVER
    // =========================
    const serverRes = await axios.post(
      `${PANEL_URL}/api/application/servers`,
      {
        name: username,
        user: userId,
        nest: 5, // <-- Pastikan ID Nest 5 ini adalah tipe NodeJS di panelmu
        egg: 15,  // <-- Pastikan ID Egg 15 ini adalah tipe NodeJS di panelmu
        docker_image: "ghcr.io/pterodactyl/yolks:nodejs_18",
        startup: "npm start",
        environment: {
          INST: "npm",
          USER_UPLOAD: "0",
          AUTO_UPDATE: "0",
          CMD_RUN: "npm start"
        },
        limits: {
          memory: ramLimit,
          swap: 0,
          disk: 1024,
          io: 500,
          cpu: 100
        },
        feature_limits: {
          databases: 1,
          allocations: 1,
          backups: 1
        },
        // Langsung mengunci ID port kosong yang kita temukan di atas
        allocation: {
          default: allocationId
        }
      },
      {
        headers: {
          Authorization: `Bearer ${API_KEY}`,
          Accept: "Application/vnd.pterodactyl.v1+json",
          "Content-Type": "application/json",
          "User-Agent": "Mozilla/5.0"
        }
      }
    );

    // =========================
    // RESPON SUKSES KE WEB
    // =========================
    return res.json({
      success: true,
      username: username.toLowerCase().replace(/\s+/g, ""),
      password,
      ram: ramLimit === 0 ? "UNLIMITED" : ramLimit,
      domain: PANEL_URL,
      server_id: serverRes.data.attributes.id
    });

  } catch (err) {
    console.log("========== LOG ERROR PTERODACTYL ==========");
    console.log(JSON.stringify(err.response?.data, null, 2));

    return res.status(500).json({
      success: false,
      error: err.response?.data || err.message
    });
  }
});

// =========================
// RUN SERVER BACKEND
// =========================
const PORT = process.env.PORT || 3000;
app.listen(PORT, "0.0.0.0", () => {
  console.log(`Backend Cyra Store running on port ${PORT}`);
});
