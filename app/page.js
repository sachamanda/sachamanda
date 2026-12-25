"use client";

import { useState } from "react";

const productos = [
  ["Seco de gallina", 5, "Platos"],
  ["Caldo de gallina", 5, "Platos"],
  ["Chuleta", 5, "Platos"],
  ["Filete de carne", 5, "Platos"],
  ["Panceta de cerdo", 5, "Platos"],
  ["Brocheta de pollo", 5, "Platos"],
  ["Brocheta mixta", 5, "Platos"],
  ["Tilapia frita", 5, "Platos"],
  ["Tilapia en salsa", 5, "Platos"],
  ["Tilapia asada", 5, "Platos"],
  ["Arroz", 1.5, "Porciones"],
  ["Patacones", 1.5, "Porciones"],
  ["Menestra", 1.5, "Porciones"],
  ["Gaseosa", 1, "Bebidas"],
  ["Ice tea", 1, "Bebidas"],
  ["Cerveza", 1, "Bebidas"],
  ["Café", 1, "Bebidas"],
  ["Infusión", 1, "Bebidas"],
  ["Agua", 0.5, "Bebidas"],
];

export default function Home() {
  const [categoria, setCategoria] = useState("Platos");
  const [pedido, setPedido] = useState([]);
  const [carrito, setCarrito] = useState([]);
  const [mesa, setMesa] = useState("1");
  const [pago, setPago] = useState("Efectivo");

  function agregar(nombre, precio) {
    setCarrito(actual => {
      const existe = actual.find(p => p.nombre === nombre);

      if (existe) {
        return actual.map(p =>
          p.nombre === nombre
            ? { ...p, cantidad: p.cantidad + 1 }
            : p
        );
      }

      return [...actual, { nombre, precio, cantidad: 1 }];
    });
  }

  function cambiarCantidad(nombre, cambio) {
    setCarrito(actual =>
      actual
        .map(p =>
          p.nombre === nombre
            ? { ...p, cantidad: p.cantidad + cambio }
            : p
        )
        .filter(p => p.cantidad > 0)
    );
  }

  function eliminar(nombre) {
    setCarrito(actual =>
      actual.filter(p => p.nombre !== nombre)
    );
  }

  const total = carrito.reduce(
    (s, p) => s + p.precio * p.cantidad,
    0
  );
    return (
    <main style={{
      maxWidth: 500,
      margin: "auto",
      padding: 20,
      fontFamily: "Arial",
      background: "#fffaf0",
      minHeight: "100vh"
    }}>
      <header style={{
        textAlign: "center",
        background: "#174d35",
        color: "white",
        padding: 22,
        borderRadius: 15
      }}>
        <h1 style={{ margin: 0 }}>SACHAMANDA</h1>
        <p>Sabores de nuestra tierra</p>
      </header>

      <h2>🍽️ Nuestra carta</h2>

      <div style={{
        display: "flex",
        gap: 8,
        flexWrap: "wrap"
      }}>
        {["Platos", "Porciones", "Bebidas"].map(c => (
          <button
            key={c}
            onClick={() => setCategoria(c)}
            style={{
              padding: 12,
              borderRadius: 10,
              border: 0,
              background: categoria === c ? "#174d35" : "#ddd",
              color: categoria === c ? "white" : "black"
            }}
          >
            {c}
          </button>
        ))}
      </div>

      {productos.filter(p => p[2] === categoria).map(p => (
        <div key={p[0]} style={{
          background: "white",
          padding: 14,
          marginTop: 10,
          borderRadius: 10,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center"
        }}>
          <div>
            <b>{p[0]}</b>
            <p style={{ margin: "5px 0" }}>
              ${p[1].toFixed(2)}
            </p>
          </div>

          <button
            onClick={() => agregar(p[0], p[1])}
            style={{
              background: "#174d35",
              color: "white",
              border: 0,
              padding: 10,
              borderRadius: 8
            }}
          >
            Añadir +
          </button>
        </div>
      ))}

      <h2>🛒 Tu pedido</h2>

      <label>Número de mesa:</label>

      <select
        value={mesa}
        onChange={e => setMesa(e.target.value)}
        style={{
          display: "block",
          padding: 10,
          margin: "8px 0",
          width: "100%"
        }}
      >
        {Array.from({ length: 15 }, (_, i) => (
          <option key={i + 1}>{i + 1}</option>
        ))}
      </select>

      {pedido.map((p, i) => (
        <div key={i} style={{
          background: "white",
          padding: 12,
          marginTop: 8,
          borderRadius: 10,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center"
        }}>
          <div>
            <b>{p.nombre}</b>
            <p>Cantidad: {p.cantidad}</p>
            <p>${(p.precio * p.cantidad).toFixed(2)}</p>
          </div>
          <div>
            <button onClick={() => cambiarCantidad(i, -1)}>−</button>
            <button onClick={() => cambiarCantidad(i, 1)}>+</button>
            <button onClick={() => eliminar(i)}>❌</button>
          </div>
        </div>
      ))}

      <h2>Total: ${total.toFixed(2)}</h2>

      <h3>Forma de pago</h3>
      <select
        value={pago}
        onChange={e => setPago(e.target.value)}
        style={{ width: "100%", padding: 12 }}
      >
        <option value="Efectivo">Efectivo</option>
        <option value="Transferencia bancaria">Transferencia bancaria</option>
      </select>

      <button
        onClick={guardarVenta}
        style={{
          width: "100%",
          padding: 15,
          marginTop: 15,
          background: "#174d35",
          color: "white",
          border: 0,
          borderRadius: 10,
          fontSize: 17
        }}
      >
        FINALIZAR VENTA
      </button>

      <h2>📊 Ventas</h2>
      <p>Ventas de hoy: ${ventasHoy.toFixed(2)}</p>
      <p>Ventas de la semana: ${ventasSemana.toFixed(2)}</p>

      <h3>Administrar carta</h3>
      {productos.map((p, i) => (
        <div key={i} style={{
          display: "flex",
          justifyContent: "space-between",
          padding: 8,
          background: "white",
          marginTop: 5
        }}>
          <span>{p[0]} - ${p[1].toFixed(2)}</span>
          <button onClick={() => cambiarDisponibilidad(p[0])}>
            {productosDesactivados.includes(p[0]) ? "Activar" : "Agotado"}
          </button>
        </div>
      ))}
    </main>
  );
}
