
"use client";

import { useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

export default function Home() {
  const [productos, setProductos] = useState([]);
  const [categoria, setCategoria] = useState("Platos");
  const [carrito, setCarrito] = useState([]);
  const [mesa, setMesa] = useState("1");
  const [pago, setPago] = useState("Efectivo");
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState("");

  useEffect(() => {
    cargarProductos();
  }, []);

  async function cargarProductos() {
    setCargando(true);

    const { data, error } = await supabase
      .from("productos")
      .select("*")
      .eq("disponible", true)
      .order("id");

    if (error) {
      setMensaje("Error al cargar productos: " + error.message);
    } else {
      setProductos(data || []);
    }

    setCargando(false);
  }

  function agregar(producto) {
    setCarrito(actual => {
      const existe = actual.find(
        p => p.id === producto.id
      );

      if (existe) {
        return actual.map(p =>
          p.id === producto.id
            ? { ...p, cantidad: p.cantidad + 1 }
            : p
        );
      }

      return [
        ...actual,
        {
          id: producto.id,
          nombre: producto.nombre,
          precio: Number(producto.precio),
          cantidad: 1
        }
      ];
    });

    setMensaje("");
  }

  function cambiarCantidad(id, cambio) {
    setCarrito(actual =>
      actual
        .map(p =>
          p.id === id
            ? { ...p, cantidad: p.cantidad + cambio }
            : p
        )
        .filter(p => p.cantidad > 0)
    );
  }

  function eliminar(id) {
    setCarrito(actual =>
      actual.filter(p => p.id !== id)
    );
  }

  const total = carrito.reduce(
    (suma, p) => suma + p.precio * p.cantidad,
    0
  );

  async function guardarVenta() {
    if (carrito.length === 0) {
      setMensaje("Añade productos antes de finalizar.");
      return;
    }

    setGuardando(true);
    setMensaje("");

    const { data, error } = await supabase.rpc(
      "registrar_pedido",
      {
        p_mesa: Number(mesa),
        p_metodo_pago: pago,
        p_productos: carrito.map(p => ({
          producto_id: p.id,
          cantidad: p.cantidad
        }))
      }
    );

    if (error) {
      setMensaje("No se pudo guardar el pedido: " + error.message);
      setGuardando(false);
      return;
    }

    setMensaje("¡Pedido registrado correctamente! Número: " + data);
    setCarrito([]);
    setGuardando(false);
  }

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
        <h1>SACHAMANDA</h1>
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

      {cargando ? (
        <p>Cargando carta...</p>
      ) : (
        productos
          .filter(p => p.categoria === categoria)
          .map(p => (
            <div key={p.id} style={{
              background: "white",
              padding: 14,
              marginTop: 10,
              borderRadius: 10,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center"
            }}>
              <div>
                <b>{p.nombre}</b>
                <p style={{ margin: "5px 0" }}>
                  ${Number(p.precio).toFixed(2)}
                </p>
              </div>

              <button
                onClick={() => agregar(p)}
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
          ))
      )}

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
          <option key={i + 1} value={i + 1}>
            Mesa {i + 1}
          </option>
        ))}
      </select>

      {carrito.map(p => (
        <div key={p.id} style={{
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

          <div style={{
            display: "flex",
            gap: 5
          }}>
            <button onClick={() => cambiarCantidad(p.id, -1)}>
              −
            </button>
            <button onClick={() => cambiarCantidad(p.id, 1)}>
              +
            </button>
            <button onClick={() => eliminar(p.id)}>
              ❌
            </button>
          </div>
        </div>
      ))}

      <h2>Total: ${total.toFixed(2)}</h2>

      <h3>Forma de pago</h3>

      <select
        value={pago}
        onChange={e => setPago(e.target.value)}
        style={{
          width: "100%",
          padding: 12
        }}
      >
        <option value="Efectivo">Efectivo</option>
        <option value="Transferencia bancaria">
          Transferencia bancaria
        </option>
      </select>

      <button
        onClick={guardarVenta}
        disabled={guardando || cargando}
        style={{
          width: "100%",
          padding: 15,
          marginTop: 15,
          background: "#174d35",
          color: "white",
          border: 0,
          borderRadius: 10,
          fontSize: 17,
          opacity: guardando ? 0.6 : 1
        }}
      >
        {guardando ? "GUARDANDO..." : "FINALIZAR PEDIDO"}
      </button>

      {mensaje && (
        <p style={{
          marginTop: 15,
          padding: 12,
          background: "white",
          borderRadius: 8,
          overflowWrap: "anywhere"
        }}>
          {mensaje}
        </p>
      )}

    </main>
  );
}
