const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3001;

const DB = path.join(__dirname, 'products.json');

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Fix Chrome DevTools
app.get('/.well-known/appspecific/com.chrome.devtools.json', (_req, res) => res.status(204).end());
app.get('/favicon.ico', (_req, res) => res.status(204).end());



const readDB = () => {
  try {

    if (!fs.existsSync(DB)) {
      console.warn("⚠️ products.json no existe. Creando archivo...");
      fs.writeFileSync(DB, JSON.stringify([], null, 2));
      return [];
    }

    const raw = fs.readFileSync(DB, 'utf8');

    if (!raw.trim()) {
      console.warn("⚠️ products.json vacío");
      return [];
    }

    const parsed = JSON.parse(raw);

    if (!Array.isArray(parsed)) {
      console.error("❌ products.json corrupto. Reiniciando...");
      writeDB([]);
      return [];
    }

    return parsed;

  } catch (error) {

    console.error("❌ Error leyendo DB:", error);
    return [];

  }
};

const writeDB = (data) => {
  try {

    fs.writeFileSync(DB, JSON.stringify(data, null, 2), 'utf8');

    console.log("💾 Base de datos actualizada");
    console.log("📦 Total productos:", data.length);

  } catch (error) {

    console.error("❌ Error escribiendo DB:", error);
    throw error;

  }
};

const genId = () =>
  Date.now().toString(36).toUpperCase() +
  Math.random().toString(36).slice(2, 6).toUpperCase();

const genSKU = (name = '') => {
  const prefix = name.slice(0, 3).toUpperCase().replace(/\s/g, 'X') || 'PRD';
  return `${prefix}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
};

/* ─────────────────────────────
   Rutas
───────────────────────────── */

// GET todos
app.get('/products', (_req, res) => {

  try {

    const products = readDB();

    res.json(products);

  } catch (error) {

    console.error("❌ Error GET /products:", error);

    res.status(500).json({
      error: 'Error al leer productos'
    });

  }

});

// GET uno
app.get('/products/:id', (req, res) => {

  try {

    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        error: "ID inválido"
      });
    }

    const products = readDB();

    const product = products.find(p => p.id === id);

    if (!product) {
      return res.status(404).json({
        error: 'Producto no encontrado'
      });
    }

    res.json(product);

  } catch (error) {

    console.error("❌ Error GET /products/:id:", error);

    res.status(500).json({
      error: 'Error al leer producto'
    });

  }

});

// POST crear
app.post('/products', (req, res) => {

  try {

    console.log("📥 Body recibido:", req.body);

    if (!req.body || typeof req.body !== "object") {
      return res.status(400).json({
        error: "Body inválido"
      });
    }

    const { name, description, category, price, stock, unit, image, sku } = req.body;

    if (!name || name.trim() === "") {
      return res.status(400).json({
        error: "El nombre es obligatorio"
      });
    }

    const products = readDB();

    const now = Date.now();

    const product = {
      id: genId(),
      name: name.trim(),
      description: description || "",
      category: category || "",
      price: Number(price) || 0,
      stock: Number(stock) || 0,
      unit: unit || "unidad",
      image: image || null,
      sku: sku || genSKU(name),
      createdAt: now,
      updatedAt: now
    };

    products.push(product);

    writeDB(products);

    console.log("✅ Producto creado:", product);

    res.status(201).json(product);

  } catch (error) {

    console.error("❌ Error POST /products:", error);

    res.status(500).json({
      error: "Error interno al crear producto"
    });

  }

});

// PUT editar
app.put('/products/:id', (req, res) => {

  try {

    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        error: "ID inválido"
      });
    }

    const products = readDB();

    const index = products.findIndex(p => p.id === id);

    if (index === -1) {
      return res.status(404).json({
        error: "Producto no encontrado"
      });
    }

    products[index] = {
      ...products[index],
      ...req.body,
      id: products[index].id,
      createdAt: products[index].createdAt,
      updatedAt: Date.now()
    };

    writeDB(products);

    res.json(products[index]);

  } catch (error) {

    console.error("❌ Error PUT /products:", error);

    res.status(500).json({
      error: "Error al actualizar producto"
    });

  }

});

// DELETE uno
app.delete('/products/:id', (req, res) => {

  try {

    const { id } = req.params;

    if (!id || typeof id !== "string") {
      return res.status(400).json({
        error: "ID inválido para eliminación"
      });
    }

    console.log("🗑️ Intentando eliminar producto:", id);

    const products = readDB();

    console.log("📦 Productos antes:", products.length);

    const exists = products.find(p => p.id === id);

    if (!exists) {

      console.warn("⚠️ Producto no encontrado:", id);

      return res.status(404).json({
        error: "Producto no encontrado",
        id
      });

    }

    const filtered = products.filter(p => p.id !== id);

    console.log("📦 Productos después:", filtered.length);

    writeDB(filtered);

    res.json({
      message: "Producto eliminado correctamente",
      deletedId: id,
      remaining: filtered.length
    });

  } catch (error) {

    console.error("❌ Error DELETE /products/:id:", error);

    res.status(500).json({
      error: "Error al eliminar producto"
    });

  }

});

// DELETE todos
app.delete('/products', (_req, res) => {

  try {

    writeDB([]);

    res.json({
      message: "Todos los productos eliminados"
    });

  } catch (error) {

    console.error("❌ Error DELETE /products:", error);

    res.status(500).json({
      error: "Error al borrar productos"
    });

  }

});

/* ─────────────────────────────
   Inicio del servidor
───────────────────────────── */

app.listen(PORT, () => {

  console.log(`\n✅ Backend corriendo en http://localhost:${PORT}`);
  console.log(`📦 Base de datos: ${DB}`);

  console.log(`\nRutas disponibles:`);

  console.log(`GET    /products`);
  console.log(`GET    /products/:id`);
  console.log(`POST   /products`);
  console.log(`PUT    /products/:id`);
  console.log(`DELETE /products/:id`);
  console.log(`DELETE /products\n`);

});