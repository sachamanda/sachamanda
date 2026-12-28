
"use client";

import { useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  { auth: { flowType: "implicit", detectSessionInUrl: false } }
);

const categorias = ["Platos", "Porciones", "Bebidas"];

export default function Home() {
  const [productos, setProductos] = useState([]);
  const [carrito, setCarrito] = useState([]);
  const [cantidadesCarta, setCantidadesCarta] = useState({});
  const [mesaSeleccionadaCamarero, setMesaSeleccionadaCamarero] = useState(null);
  const [mesaSeleccionadaAdmin, setMesaSeleccionadaAdmin] = useState(null);
  const [consumoMesa, setConsumoMesa] = useState([]);
  const [categoria, setCategoria] = useState("Platos");
  const [mesa, setMesa] = useState("");
  const [tokenMesa, setTokenMesa] = useState("");
  const [mesasPublicas, setMesasPublicas] = useState([]);
  const [pago, setPago] = useState("Efectivo");
  const [mensaje, setMensaje] = useState("");
  const [guardando, setGuardando] = useState(false);

  const [usuario, setUsuario] = useState(null);
  const [mostrarAdmin, setMostrarAdmin] = useState(false);
  const [seccionAdmin, setSeccionAdmin] = useState("pedidos");
  const [email, setEmail] = useState("Jjenterprise0125@gmail.com");
  const [password, setPassword] = useState("");
  const [pedidos, setPedidos] = useState([]);
  const [detalles, setDetalles] = useState([]);
  const [mesas, setMesas] = useState([]);
  const [cargandoAdmin, setCargandoAdmin] = useState(false);
  const [estadoSincronizacion, setEstadoSincronizacion] = useState("Esperando actualización...");
const [inventario, setInventario] = useState([]);
const [cargandoInventario, setCargandoInventario] = useState(false);
const [creandoAccesoCamarero, setCreandoAccesoCamarero] = useState(false);
const [recuperacionPassword, setRecuperacionPassword] = useState(false);
const [nuevaPassword, setNuevaPassword] = useState("");
const [guardandoPassword, setGuardandoPassword] = useState(false);
  const esAdmin = usuario?.app_metadata?.role === "admin";
  const esCamarero = usuario?.app_metadata?.role === "camarero";
  const esPersonal = esAdmin || esCamarero;

  useEffect(() => {
    let activo = true;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!activo) return;
      setUsuario(session?.user ?? null);
      if (event === "PASSWORD_RECOVERY") {
        setRecuperacionPassword(true);
        setMostrarAdmin(true);
        setMensaje("Crea ahora la contraseña del camarero.");
      }
    });

    async function recuperarSesion() {
      const params = new URLSearchParams(window.location.search);
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      const code = params.get("code");
      const tokenHash = params.get("token_hash");
      const type = params.get("type");
      let data = null;
      let error = null;

      if (code) {
        ({ data, error } = await supabase.auth.exchangeCodeForSession(code));
      } else if (tokenHash && (type === "recovery" || type === "invite" || type === "signup" || type === "email")) {
        ({ data, error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type }));
      } else if (hashParams.get("access_token") && hashParams.get("refresh_token")) {
        ({ data, error } = await supabase.auth.setSession({
          access_token: hashParams.get("access_token"),
          refresh_token: hashParams.get("refresh_token"),
        }));
      }

      if (!activo) return;
      if (code || tokenHash || hashParams.get("access_token")) {
        if (error) {
          setMensaje("El enlace no se pudo validar: " + error.message + ". Habrá que solicitar uno nuevo.");
          setMostrarAdmin(true);
          return;
        }
        setUsuario(data?.session?.user ?? null);
        setRecuperacionPassword(true);
        setMostrarAdmin(true);
        setMensaje("Enlace validado. Crea ahora la contraseña del camarero.");
        window.history.replaceState({}, document.title, window.location.pathname);
        return;
      }

      const { data: sesion } = await supabase.auth.getSession();
      if (activo) setUsuario(sesion.session?.user ?? null);
    }

    recuperarSesion();

    return () => {
      activo = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    try {
      const guardada = JSON.parse(localStorage.getItem("sachamanda_sesion_mesa") || "null");
      if (guardada?.mesa && guardada?.token) {
        setMesa(String(guardada.mesa));
        setTokenMesa(guardada.token);
      }
    } catch { localStorage.removeItem("sachamanda_sesion_mesa"); }
  }, []);

  useEffect(() => {
    async function cargarMesasPublicas() {
      const { data, error } = await supabase.from("mesas_control").select("numero_mesa, habilitada, estado").eq("habilitada", true).order("numero_mesa");
      if (error) { setMensaje("No se pudieron cargar las mesas: " + error.message); return; }
      setMesasPublicas(data || []);
      if (tokenMesa && mesa) {
        const actual = (data || []).find((m) => String(m.numero_mesa) === String(mesa));
        if (!actual || actual.estado === "cerrada") {
          localStorage.removeItem("sachamanda_sesion_mesa");
          setMesa(""); setTokenMesa(""); setConsumoMesa([]); setCarrito([]);
          setMensaje("La cuenta de esta mesa ya se ha cerrado. Puedes elegir otra mesa.");
        }
      }
    }
    cargarMesasPublicas();
    const timer = setInterval(cargarMesasPublicas, 5000);
    return () => clearInterval(timer);
  }, [mesa, tokenMesa]);
  useEffect(() => {
    let activo = true;
    async function cargarConsumo() {
      if (!mesa) { setConsumoMesa([]); return; }
      const { data, error } = await supabase.rpc("consultar_consumo_mesa", { p_mesa: Number(mesa) });
      if (!activo) return;
      if (error) {
        setMensaje("No se pudo consultar la cuenta de la mesa: " + error.message);
        return;
      }
      setConsumoMesa(data || []);
    }
    cargarConsumo();
    const timer = setInterval(cargarConsumo, 5000);
    return () => { activo = false; clearInterval(timer); };
  }, [mesa]);

  useEffect(() => {
    async function cargarProductos() {
      let consulta = supabase
        .from("productos")
        .select("*")
        .order("id");

      if (!esAdmin) {
        consulta = consulta.eq("disponible", true);
      }

      const { data, error } = await consulta;

      if (error) {
        setMensaje("Error al cargar productos: " + error.message);
      } else {
        setProductos(data || []);
      }
    }

    cargarProductos();
  }, [esAdmin]);
useEffect(() => {
  if (!esAdmin) {
    setInventario([]);
    return;
  }
  async function cargarInventario() {
    setCargandoInventario(true);

    const { data, error } = await supabase
      .from("inventario")
      .select("*")
      .order("id");

    if (error) {
      setMensaje("Error al cargar inventario: " + error.message);
    } else {
      setInventario(data || []);
    }

    setCargandoInventario(false);
  }

  cargarInventario();
}, [esAdmin]);
  useEffect(() => {
    if (!esPersonal) {
      setPedidos([]);
      setDetalles([]);
      setMesas([]);
      return;
    }
    async function cargarPedidos() {
      setCargandoAdmin(true);
      const { data: lista, error } = await supabase.from("pedidos").select("*").order("creado_en", { ascending: false });
      if (error) {
        setMensaje("Error al cargar pedidos: " + error.message);
        setCargandoAdmin(false);
        return;
      }
      const { data: mesasLista, error: errorMesas } = await supabase.from("mesas_control").select("*").order("numero_mesa");
      if (errorMesas) setMensaje("Error al cargar mesas: " + errorMesas.message);
      else setMesas(mesasLista || []);
      setPedidos(lista || []);
      if (lista && lista.length > 0) {
        const ids = lista.map((p) => p.id);
        const { data: lineas, error: errorDetalles } = await supabase.from("detalle_pedidos").select("*").in("pedido_id", ids);
        if (errorDetalles) setMensaje("Error al cargar detalles: " + errorDetalles.message);
        else setDetalles(lineas || []);
      } else setDetalles([]);
      setCargandoAdmin(false);
    }
    cargarPedidos();
  }, [esPersonal]);

  useEffect(() => {
    if (!esPersonal) {
      setEstadoSincronizacion("Sin sesión de personal");
      return;
    }
    let activo = true;
    let temporizador;
    let actualizando = false;
    async function actualizarPanel() {
      if (!activo || actualizando || document.visibilityState === "hidden") return;
      actualizando = true;
      try {
        const consultas = await Promise.all([
          supabase.from("pedidos").select("*").order("creado_en", { ascending: false }),
          supabase.from("mesas_control").select("*").order("numero_mesa"),
          esAdmin ? supabase.from("inventario").select("*").order("id") : Promise.resolve({ data: [], error: null }),
          esAdmin ? supabase.from("productos").select("*").order("id") : Promise.resolve({ data: [], error: null }),
        ]);
        if (!activo) return;
        const [respuestaPedidos, respuestaMesas, respuestaInventario, respuestaProductos] = consultas;
        const errores = [respuestaPedidos.error, respuestaMesas.error, respuestaInventario.error, respuestaProductos.error].filter(Boolean);
        if (errores.length) {
          setEstadoSincronizacion("Error al actualizar: " + errores.map((e) => e.message).join(" | "));
        } else {
          const lista = respuestaPedidos.data || [];
          setPedidos(lista);
          setMesas(respuestaMesas.data || []);
          if (esAdmin) {
            setInventario(respuestaInventario.data || []);
            setProductos(respuestaProductos.data || []);
          }
          if (lista.length > 0) {
            const ids = lista.map((p) => p.id);
            const { data: lineas, error: errorDetalles } = await supabase.from("detalle_pedidos").select("*").in("pedido_id", ids);
            if (!activo) return;
            if (errorDetalles) setEstadoSincronizacion("Error al actualizar detalles: " + errorDetalles.message);
            else {
              setDetalles(lineas || []);
              setEstadoSincronizacion("Actualizado automáticamente: " + new Date().toLocaleTimeString());
            }
          } else {
            setDetalles([]);
            setEstadoSincronizacion("Actualizado automáticamente: " + new Date().toLocaleTimeString());
          }
        }
      } catch (error) {
        if (activo) setEstadoSincronizacion("Error de conexión: " + (error?.message || "No se pudo actualizar"));
      } finally {
        actualizando = false;
        if (activo) temporizador = setTimeout(actualizarPanel, 5000);
      }
    }
    function actualizarAlVolver() {
      if (document.visibilityState === "visible") {
        clearTimeout(temporizador);
        actualizarPanel();
      }
    }
    actualizarPanel();
    document.addEventListener("visibilitychange", actualizarAlVolver);
    window.addEventListener("focus", actualizarAlVolver);
    return () => {
      activo = false;
      clearTimeout(temporizador);
      document.removeEventListener("visibilitychange", actualizarAlVolver);
      window.removeEventListener("focus", actualizarAlVolver);
    };
  }, [esPersonal, esAdmin]);

  function agregar(producto, cantidad = 1) {
    if (cantidad < 1) return;
    setCarrito((actual) => {
      const existe = actual.find((p) => p.id === producto.id);
      if (existe) {
        return actual.map((p) =>
          p.id === producto.id
            ? { ...p, cantidad: p.cantidad + cantidad }
            : p
        );
      }
      return [...actual, { ...producto, cantidad }];
    });
  }

  function cambiarCantidadCarta(producto, cambio) {
    const nuevaCantidad = Math.max(0, (cantidadesCarta[producto.id] ?? 0) + cambio);
    setCantidadesCarta((actual) => ({ ...actual, [producto.id]: nuevaCantidad }));
    setCarrito((actual) => {
      const existe = actual.some((p) => p.id === producto.id);
      if (nuevaCantidad === 0) return actual.filter((p) => p.id !== producto.id);
      if (existe) return actual.map((p) => p.id === producto.id ? { ...p, cantidad: nuevaCantidad } : p);
      return [...actual, { ...producto, cantidad: nuevaCantidad }];
    });
  }

  function cambiarCantidad(id, cambio) {
    setCarrito((actual) =>
      actual
        .map((p) =>
          p.id === id
            ? { ...p, cantidad: p.cantidad + cambio }
            : p
        )
        .filter((p) => p.cantidad > 0)
    );
  }

  function eliminar(id) {
    setCarrito((actual) => actual.filter((p) => p.id !== id));
  }

  const total = carrito.reduce(
    (suma, p) => suma + Number(p.precio) * p.cantidad,
    0
  );

 async function guardarVenta() {
  if (!mesa || !tokenMesa) { setMensaje("Primero selecciona y reserva una mesa disponible."); return; }
  if (carrito.length === 0) {
    setMensaje("Añade algún producto al pedido.");
    return;
  }

  setGuardando(true);
  setMensaje("");

  const { error } = await supabase.rpc("registrar_pedido", {
    p_mesa: Number(mesa),
    p_metodo_pago: pago,
    p_productos: carrito.map((p) => ({ producto_id: p.id, cantidad: p.cantidad })),
    p_token_sesion: tokenMesa,
  });

  if (error) {
    setMensaje("No se pudo guardar el pedido: " + error.message);
  } else {
    // Se vacía solo el nuevo carrito; el consumo acumulado se consulta por separado.
    setCarrito([]);
    const { data: consumoActualizado, error: errorConsumo } = await supabase.rpc(
      "consultar_consumo_mesa",
      { p_mesa: Number(mesa) }
    );
    if (!errorConsumo) setConsumoMesa(consumoActualizado || []);

    const { error: errorAlerta } = await supabase.functions.invoke(
      "alertas-inventario",
      { method: "POST" }
    );

    if (errorAlerta) {
      setMensaje("Pedido registrado, pero falló la comprobación del inventario: " + errorAlerta.message);
    } else {
      setMensaje("¡Pedido añadido a la cuenta de la mesa " + mesa + "! Puedes realizar otro pedido y se acumulará.");
    }
  }

  setGuardando(false);
} 
  async function solicitarPago() {
    if (!mesa || !tokenMesa) return;
    const { error } = await supabase.rpc("solicitar_pago_mesa", { p_mesa: Number(mesa), p_token_sesion: tokenMesa });
    if (error) { setMensaje("No se pudo solicitar el pago: " + error.message); return; }
    setMensaje("Solicitud de pago enviada. Tu consumo seguirá visible hasta que el administrador confirme el pago.");
  }

  async function cambiarHabilitacionMesa(m) {
    const { error } = await supabase.rpc("cambiar_habilitacion_mesa", { p_mesa: Number(m.numero_mesa), p_habilitada: !m.habilitada });
    if (error) { setMensaje("No se pudo cambiar la mesa: " + error.message); return; }
    const { data } = await supabase.from("mesas_control").select("*").order("numero_mesa");
    setMesas(data || []);
  }

  async function liberarMesa(m) {
    if (!window.confirm("¿Liberar la mesa " + m.numero_mesa + "? Se cancelará la cuenta pendiente y se devolverán las existencias al inventario. Esta acción no registra un pago.")) return;
    const { error } = await supabase.rpc("liberar_mesa_admin", { p_mesa: Number(m.numero_mesa) });
    if (error) { setMensaje("No se pudo liberar la mesa: " + error.message); return; }
    const { data } = await supabase.from("mesas_control").select("*").order("numero_mesa");
    setMesas(data || []); setMensaje("Mesa " + m.numero_mesa + " liberada. La cuenta anterior quedó cancelada.");
  }

  async function confirmarPagoMesa(m) {
    if (!window.confirm("¿Confirmas que has recibido el pago completo de la mesa " + m.numero_mesa + "?")) return;
    const { error } = await supabase.rpc("confirmar_pago_mesa", { p_mesa: Number(m.numero_mesa) });
    if (error) { setMensaje("No se pudo cerrar la cuenta: " + error.message); return; }
    const { data } = await supabase.from("mesas_control").select("*").order("numero_mesa");
    setMesas(data || []);
    setMensaje("Pago confirmado. Cuenta a cero y mesa cerrada.");
  }
  async function iniciarSesion(e) {
    e.preventDefault();
    setMensaje("");

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setMensaje("No se pudo iniciar sesión: " + error.message);
      return;
    }

    const rol = data.user?.app_metadata?.role;
    if (rol !== "admin" && rol !== "camarero") {
      await supabase.auth.signOut();
      setMensaje("Esta cuenta no tiene permisos de personal.");
      return;
    }
    setPassword("");
    setMostrarAdmin(true);
    setMensaje(rol === "admin" ? "Sesión de administrador iniciada." : "Sesión de camarero iniciada.");
  }

  async function cerrarSesion() {
  await supabase.auth.signOut();
  setMostrarAdmin(false);
  setPassword("");
  setMensaje("Sesión cerrada.");
}

async function enviarEnlaceCrearPasswordCamarero() {
  setMensaje("Enviando enlace para crear la contraseña...");
  const { error } = await supabase.auth.resetPasswordForEmail("jjenterprise0125+camarero@gmail.com", { redirectTo: "https://sachamanda-omega.vercel.app/" });
  if (error) setMensaje("No se pudo enviar el enlace: " + error.message);
  else setMensaje("Enlace enviado. Abre el nuevo correo y pulsa el enlace para crear la contraseña del camarero.");
}

async function guardarNuevaPassword(e) {
  e.preventDefault();
  if (nuevaPassword.length < 8) {
    setMensaje("La contraseña debe tener al menos 8 caracteres.");
    return;
  }
  setGuardandoPassword(true);
  const { error } = await supabase.auth.updateUser({ password: nuevaPassword });
  if (error) setMensaje("No se pudo guardar la contraseña: " + error.message);
  else {
    setRecuperacionPassword(false);
    setNuevaPassword("");
    setMostrarAdmin(true);
    setMensaje("Contraseña del camarero creada. Ya puedes entrar con el alias y la nueva contraseña.");
  }
  setGuardandoPassword(false);
}

async function crearAccesoCamarero() {
  const confirmar = window.confirm("Se enviará una invitación para crear la contraseña del camarero al mismo buzón de Gmail. ¿Continuar?");
  if (!confirmar) return;
  setCreandoAccesoCamarero(true);
  setMensaje("Enviando invitación al camarero...");
  const { data, error } = await supabase.functions.invoke("crear-acceso-camarero", { method: "POST" });
  if (error) {
    setMensaje("No se pudo enviar la invitación: " + error.message);
  } else if (data?.error) {
    setMensaje("No se pudo enviar la invitación: " + data.error);
  } else {
    setMensaje(data?.message || "Invitación enviada correctamente.");
  }
  setCreandoAccesoCamarero(false);
}

async function cambiarDisponibilidadProducto(producto) {
  const nuevaDisponibilidad = !producto.disponible;

  const { error } = await supabase
    .from("productos")
    .update({ disponible: nuevaDisponibilidad })
    .eq("id", producto.id);

  if (error) {
    setMensaje("Error al cambiar disponibilidad: " + error.message);
    return;
  }

  setProductos((actuales) =>
    actuales.map((p) =>
      p.id === producto.id ? { ...p, disponible: nuevaDisponibilidad } : p
    )
  );

  setMensaje(
    producto.nombre + (nuevaDisponibilidad ? " ahora está disponible." : " ya no está disponible.")
  );
}

async function cambiarCantidadInventario(item) {
  const respuesta = window.prompt(
    "Nueva cantidad para " + item.producto,
    String(item.cantidad)
  );

  if (respuesta === null) return;

  const cantidad = Number(respuesta);

  if (!Number.isInteger(cantidad) || cantidad < 0) {
    alert("Introduce un número entero igual o mayor que cero.");
    return;
  }

  const { data: actualizada, error } = await supabase
    .from("inventario")
    .update({
      cantidad,
      actualizado_en: new Date().toISOString(),
    })
    .eq("id", item.id)
    .select("id, producto, cantidad")
    .maybeSingle();

  if (error) {
    setMensaje("Error al guardar inventario en Supabase: " + error.message);
    return;
  }

  if (!actualizada) {
    setMensaje("No se guardó ningún cambio en Supabase. Comprueba los permisos de administrador.");
    return;
  }

  setInventario((actual) =>
    actual.map((i) =>
      i.id === actualizada.id ? { ...i, cantidad: actualizada.cantidad } : i
    )
  );

  const { error: errorAlerta } = await supabase.functions.invoke(
    "alertas-inventario",
    { method: "POST" }
  );

  if (errorAlerta) {
    setMensaje("Inventario actualizado, pero falló la comprobación de alertas: " + errorAlerta.message);
  } else {
    setMensaje("Inventario actualizado correctamente.");
  }
}

  async function aceptarPedido(pedido) {
    const ids = pedido.ids?.length ? pedido.ids : [pedido.id];
    const pendientes = ids.filter((id) => pedidos.some((p) => p.id === id && p.aceptado === false));
    if (pendientes.length === 0) return;
    for (const id of pendientes) {
      const { error } = await supabase.rpc("aceptar_pedido", { p_pedido_id: id });
      if (error) {
        setMensaje("No se pudo aceptar el pedido: " + error.message);
        return;
      }
    }
    setPedidos((actual) => actual.map((p) => pendientes.includes(p.id) ? { ...p, aceptado: true } : p));
    setMensaje("Pedido de mesa " + pedido.mesa + " aceptado.");
  }

  async function cambiarEstado(pedido, nuevoEstado) {
    const ids = pedido.ids?.length ? pedido.ids : [pedido.id];
    const { error } = await supabase
      .from("pedidos")
      .update({ estado: nuevoEstado })
      .in("id", ids);

    if (error) {
      setMensaje("Error al actualizar pedido: " + error.message);
      return;
    }

    setPedidos((actual) =>
      actual.map((p) =>
        ids.includes(p.id) ? { ...p, estado: nuevoEstado } : p
      )
    );
  }
const hoy = new Date().toLocaleDateString("en-CA", {
  timeZone: "America/Guayaquil",
});

const inicioSemana = new Date();
const diaSemana = (inicioSemana.getDay() + 6) % 7;
inicioSemana.setDate(inicioSemana.getDate() - diaSemana);

const lunes = inicioSemana.toLocaleDateString("en-CA", {
  timeZone: "America/Guayaquil",
});

const pedidosHoy = pedidos.filter(
  (p) =>
    new Date(p.creado_en).toLocaleDateString("en-CA", {
      timeZone: "America/Guayaquil",
    }) === hoy && p.estado !== "cancelado"
);

const pedidosSemana = pedidos.filter((p) => {
  const fecha = new Date(p.creado_en).toLocaleDateString("en-CA", {
    timeZone: "America/Guayaquil",
  });
  return fecha >= lunes && fecha <= hoy && p.estado !== "cancelado";
});

const ventasHoy = pedidosHoy.reduce(
  (s, p) => s + Number(p.total), 0
);

const ventasSemana = pedidosSemana.reduce(
  (s, p) => s + Number(p.total), 0
);
  const efectivoHoy = pedidosHoy
  .filter(p => p.metodo_pago === "Efectivo")
  .reduce((s, p) => s + Number(p.total), 0);

const transferenciaHoy = pedidosHoy
  .filter(p => p.metodo_pago === "Transferencia bancaria")
  .reduce((s, p) => s + Number(p.total), 0);

const efectivoSemana = pedidosSemana
  .filter(p => p.metodo_pago === "Efectivo")
  .reduce((s, p) => s + Number(p.total), 0);

const transferenciaSemana = pedidosSemana
  .filter(p => p.metodo_pago === "Transferencia bancaria")
  .reduce((s, p) => s + Number(p.total), 0);

  // Una sola tarjeta por cuenta/sesión de mesa, incluso si hubiera pedidos antiguos duplicados.
  const cuentasAbiertas = Object.values(
    pedidos
      .filter((p) => !p.pagado && p.estado !== "cancelado")
      .reduce((grupos, p) => {
        const clave = p.cuenta_id || "pedido-" + p.id;
        if (!grupos[clave]) {
          grupos[clave] = {
            ...p,
            ids: [],
            total: 0,
            lineas: [],
          };
        }
        const cuenta = grupos[clave];
        cuenta.ids.push(p.id);
        cuenta.total += Number(p.total || 0);
        if (new Date(p.creado_en) < new Date(cuenta.creado_en)) {
          cuenta.creado_en = p.creado_en;
        }
        if (p.solicitud_pago) cuenta.solicitud_pago = true;
        if (p.aceptado === false) cuenta.aceptado = false;
        return grupos;
      }, {})
  ).map((cuenta) => {
    const ids = new Set(cuenta.ids);
    const lineas = detalles.filter((d) => ids.has(d.pedido_id));
    const agrupadas = Object.values(lineas.reduce((acc, d) => {
      const clave = [d.producto_id, d.nombre_producto, d.precio_unitario].join("|");
      if (!acc[clave]) acc[clave] = { ...d };
      else {
        acc[clave].cantidad += Number(d.cantidad || 0);
        acc[clave].subtotal += Number(d.subtotal || 0);
      }
      return acc;
    }, {}));
    return { ...cuenta, lineas: agrupadas };
  });
  if (recuperacionPassword) {
    return (
      <main style={estilos.fondo}>
        <header style={estilos.cabecera}><h1>SACHAMANDA</h1><p>Crear contraseña de camarero</p></header>
        <div style={estilos.contenedor}>
          <section style={estilos.tarjeta}>
            <h2>Crear contraseña de camarero</h2>
            <form onSubmit={guardarNuevaPassword}>
              <label>Nueva contraseña (mínimo 8 caracteres)</label>
              <input style={estilos.selector} type="password" value={nuevaPassword}
                onChange={(e) => setNuevaPassword(e.target.value)} minLength={8}
                required autoComplete="new-password" />
              <button style={estilos.boton} type="submit" disabled={guardandoPassword}>
                {guardandoPassword ? "GUARDANDO..." : "GUARDAR CONTRASEÑA"}
              </button>
            </form>
            {mensaje && <p style={estilos.mensaje}>{mensaje}</p>}
          </section>
        </div>
      </main>
    );
  }

  if (mostrarAdmin && esAdmin) {
    return (
      <main style={estilos.fondo}>
        <style>{`@keyframes parpadeoMesa { 0%, 100% { opacity: 1; } 50% { opacity: .35; } }`}</style>
        <header style={estilos.cabecera}>
          <h1>SACHAMANDA</h1>
          <p>Panel de administración</p>
        </header>

        <div style={{ ...estilos.contenedor, paddingBottom: "100px" }}>
          <button style={estilos.boton} onClick={cerrarSesion}>
            CERRAR SESIÓN
          </button>

          <button
            style={{ ...estilos.boton, width: "100%", marginTop: "8px" }}
            onClick={crearAccesoCamarero}
            disabled={creandoAccesoCamarero}
          >
            {creandoAccesoCamarero ? "ENVIANDO INVITACIÓN..." : "CREAR ACCESO DE CAMARERO"}
          </button>

          <button style={{ ...estilos.boton, width: "100%", marginTop: "8px" }} onClick={() => window.location.reload()}>
            ACTUALIZAR PANEL
          </button>

          {seccionAdmin === "mesas" && (
            <>
              <h2>Control de mesas</h2>
              <p>Las mesas parpadean cuando llega un pedido nuevo o cuando el cliente solicita pagar.</p>
              <div style={estilos.rejillaMesas}>
                {Array.from({ length: 15 }, (_, index) => {
                  const numero = index + 1;
                  const m = mesas.find((item) => Number(item.numero_mesa) === numero);
                  const cuenta = m?.cuenta_id ? cuentasAbiertas.find((p) => p.cuenta_id === m.cuenta_id) : null;
                  const pedidoNuevo = Boolean(cuenta && cuenta.aceptado === false);
                  const solicitaPago = Boolean(cuenta && cuenta.solicitud_pago);
                  const alerta = pedidoNuevo || solicitaPago;
                  return (
                    <button key={numero} type="button" onClick={() => setMesaSeleccionadaAdmin(numero)}
                      style={{ ...estilos.iconoMesa, background: alerta ? "#fff0d6" : cuenta ? "#e5f1e7" : "#f1f1f1", borderColor: alerta ? "#c47a00" : cuenta ? "#174d35" : "#aaa", outline: mesaSeleccionadaAdmin === numero ? "3px solid #c47a00" : "none", animation: alerta ? "parpadeoMesa 1s infinite" : "none" }}>
                      <span style={{ fontSize: "27px" }}>🪑</span>
                      <strong>Mesa {numero}</strong>
                      <small>{solicitaPago ? "SOLICITA PAGO" : pedidoNuevo ? "PEDIDO NUEVO" : cuenta ? "OCUPADA" : m?.habilitada ? "DISPONIBLE" : "CERRADA"}</small>
                    </button>
                  );
                })}
              </div>
              {mesaSeleccionadaAdmin && (() => {
                const m = mesas.find((item) => Number(item.numero_mesa) === Number(mesaSeleccionadaAdmin));
                if (!m) return <p>Cargando información de la mesa...</p>;
                const cuenta = m.cuenta_id ? cuentasAbiertas.find((p) => p.cuenta_id === m.cuenta_id) : null;
                const totalCuenta = cuenta?.total || 0;
                const solicitaPago = Boolean(cuenta?.solicitud_pago);
                return (
                  <section style={estilos.tarjeta}>
                    <button style={estilos.botonSecundario} onClick={() => setMesaSeleccionadaAdmin(null)}>← VOLVER A LAS MESAS</button>
                    <h2>Mesa {m.numero_mesa}</h2>
                    <p>Estado: {String(m.estado || "cerrada").replace("_", " ").toUpperCase()}</p>
                    <p>{m.habilitada ? "HABILITADA PARA CLIENTES" : "NO HABILITADA"}</p>
                    {cuenta ? (
                      <>
                        <h3>Cuenta #{cuenta.id}</h3>
                        {cuenta.lineas.map((d, index) => <p key={d.id || index}>{d.nombre_producto} × {d.cantidad} — ${Number(d.subtotal || 0).toFixed(2)}</p>)}
                        <strong>Total de la cuenta: ${Number(totalCuenta).toFixed(2)}</strong>
                        {cuenta.aceptado === false && <button style={{ ...estilos.botonFinal, marginTop: "10px" }} onClick={() => aceptarPedido(cuenta)}>ACEPTAR PEDIDO</button>}
                        {solicitaPago && <button style={{ ...estilos.botonFinal, background: "#9a5b00" }} onClick={() => confirmarPagoMesa(m)}>CONFIRMAR PAGO Y CERRAR MESA</button>}
                        <button style={{ ...estilos.boton, background: "#8b2525", marginTop: "8px" }} onClick={() => liberarMesa(m)}>LIBERAR MESA Y CANCELAR CUENTA</button>
                      </>
                    ) : (
                      <button style={estilos.boton} onClick={() => cambiarHabilitacionMesa(m)}>{m.habilitada ? "DESACTIVAR MESA" : "ACTIVAR MESA"}</button>
                    )}
                  </section>
                );
              })()}
            </>
          )}
          {seccionAdmin === "productos" && (
            <>
              <h2>Productos</h2>
              <h3>Disponibilidad manual — Porciones y Bebidas</h3>
              {productos
                .filter((p) => p.categoria === "Porciones" || p.categoria === "Bebidas")
                .map((p) => (
                  <div key={p.id} style={estilos.fila}>
                    <div style={{ flex: 1 }}>
                      <strong>{p.nombre}</strong>
                      <div>${Number(p.precio).toFixed(2)}</div>
                      <small>{p.categoria}</small>
                      <p style={{ fontSize: "12px", marginBottom: 0 }}>
                        {p.disponible ? "DISPONIBLE" : "NO DISPONIBLE"}
                      </p>
                    </div>
                    <button
                      style={{
                        ...estilos.boton,
                        background: p.disponible ? "#8b2525" : "#174d35",
                      }}
                      onClick={() => cambiarDisponibilidadProducto(p)}
                    >
                      {p.disponible ? "MARCAR NO DISPONIBLE" : "MARCAR DISPONIBLE"}
                    </button>
                  </div>
                ))}
              <h3>Disponibilidad automática según inventario — Platos</h3>
              {productos
                .filter((p) => p.categoria === "Platos")
                .map((p) => (
                  <div key={p.id} style={estilos.fila}>
                    <div style={{ flex: 1 }}>
                      <strong>{p.nombre}</strong>
                      <div>${Number(p.precio).toFixed(2)}</div>
                      <small>{p.categoria}</small>
                      <p style={{ fontSize: "12px", marginBottom: 0 }}>
                        Automática según existencias del inventario
                      </p>
                    </div>
                  </div>
                ))}
            </>
          )}

          {seccionAdmin === "inventario" && (
            <>
              <h2>Inventario</h2>
              {cargandoInventario && <p>Cargando inventario...</p>}
              {inventario.map((item) => (
                <div key={item.id} style={estilos.tarjeta}>
                  <strong>{item.producto}</strong>
                  <p>Existencias: {item.cantidad} unidades</p>
                  {["chuleta", "gallina", "tilapia", "costilla", "carne", "panceta"].includes(String(item.producto).trim().toLowerCase()) && item.cantidad <= item.alerta_en && (
                    <p style={{ color: "red", fontWeight: "bold" }}>⚠️ STOCK BAJO</p>
                  )}
                  <button style={estilos.boton} onClick={() => cambiarCantidadInventario(item)}>
                    ACTUALIZAR EXISTENCIAS
                  </button>
                </div>
              ))}
            </>
          )}

          {seccionAdmin === "ventas" && (
            <>
              <h2>Resumen de ventas</h2>
              <div style={estilos.tarjeta}>
                <h3>Ventas de hoy</h3>
                <p>Efectivo: ${efectivoHoy.toFixed(2)}</p>
                <p>Transferencias: ${transferenciaHoy.toFixed(2)}</p>
                <h2>${ventasHoy.toFixed(2)}</h2>
                <p>{pedidosHoy.length} pedidos</p>
              </div>
              <div style={estilos.tarjeta}>
                <h3>Ventas de esta semana</h3>
                <p>Efectivo: ${efectivoSemana.toFixed(2)}</p>
                <p>Transferencias: ${transferenciaSemana.toFixed(2)}</p>
                <h2>${ventasSemana.toFixed(2)}</h2>
                <p>{pedidosSemana.length} pedidos</p>
              </div>
            </>
          )}

          {seccionAdmin === "pedidos" && (
            <>
          <h2>Cuentas abiertas</h2>

          <p>Pedidos, inventario y disponibilidad se actualizan automáticamente cada 5 segundos.</p>
          <p role="status" style={{ fontSize: "13px", color: estadoSincronizacion.startsWith("Error") ? "red" : "green" }}>
            {estadoSincronizacion}
          </p>

          {cargandoAdmin && <p>Cargando pedidos...</p>}

          {cuentasAbiertas.map((p) => (
              <div key={p.cuenta_id || p.id} style={estilos.tarjeta}>
                <h3>Cuenta #{p.id} — Mesa {p.mesa}</h3>
                <p>Fecha: {new Date(p.creado_en).toLocaleString("es-ES")}</p>
                <p>Pago: {p.metodo_pago}</p>
                {p.lineas.map((d, index) => (
                  <p key={d.id || index}>
                    {d.nombre_producto} × {d.cantidad} — $
                    {Number(d.subtotal).toFixed(2)}
                  </p>
                ))}
                <strong>Total de la cuenta: ${Number(p.total).toFixed(2)}</strong>
                {p.aceptado === false && <button style={{ ...estilos.botonFinal, marginTop: "10px" }} onClick={() => aceptarPedido(p)}>ACEPTAR PEDIDO</button>}
                <p>Estado: {p.estado}</p>
                <select
                  style={estilos.selector}
                  value={p.estado}
                  onChange={(e) => cambiarEstado(p, e.target.value)}
                >
                  <option value="recibido">Recibido</option>
                  <option value="preparando">Preparando</option>
                  <option value="servido">Servido</option>
                  <option value="cancelado">Cancelado</option>
                </select>
              </div>
          ))}
            </>
          )}

          <nav aria-label="Navegación de administración" style={estilos.navegacionInferior}>
            {[
              ["pedidos", "📋", "Pedidos"],
              ["productos", "🍽️", "Productos"],
              ["inventario", "📦", "Inventario"],
              ["ventas", "📊", "Ventas"],
              ["mesas", "🪑", "Mesas"],
            ].map(([id, icono, titulo]) => (
              <button key={id} onClick={() => setSeccionAdmin(id)} style={{ ...estilos.botonNavegacion, background: seccionAdmin === id ? "#174d35" : "#fff", color: seccionAdmin === id ? "#fff" : "#174d35" }}>
                <span style={{ fontSize: "19px" }}>{icono}</span>
                <span>{titulo}</span>
              </button>
            ))}
          </nav>

        </div>
      </main>
    );
  }

  if (mostrarAdmin && esCamarero) {
    const cuentaSeleccionada = mesaSeleccionadaCamarero
      ? cuentasAbiertas.find((p) => Number(p.mesa) === Number(mesaSeleccionadaCamarero))
      : null;
    const mesaActual = mesaSeleccionadaCamarero
      ? mesas.find((m) => Number(m.numero_mesa) === Number(mesaSeleccionadaCamarero))
      : null;
    return (
      <main style={estilos.fondo}>
        <style>{`@keyframes parpadeoMesa { 0%, 100% { opacity: 1; } 50% { opacity: .35; } }`}</style>
        <header style={estilos.cabecera}>
          <h1>SACHAMANDA</h1>
          <p>Panel de camarero</p>
        </header>
        <div style={estilos.contenedor}>
          <button style={estilos.boton} onClick={cerrarSesion}>CERRAR SESIÓN</button>
          <h2>Mesas</h2>
          <p>Toca una mesa para consultar su cuenta. Las mesas con pedidos nuevos parpadean hasta que se acepten.</p>
          <p role="status" style={{ fontSize: "13px", color: estadoSincronizacion.startsWith("Error") ? "red" : "green" }}>{estadoSincronizacion}</p>
          {cargandoAdmin && <p>Cargando mesas...</p>}
          <div style={estilos.rejillaMesas}>
            {Array.from({ length: 15 }, (_, index) => {
              const numero = index + 1;
              const m = mesas.find((item) => Number(item.numero_mesa) === numero);
              const cuenta = cuentasAbiertas.find((p) => Number(p.mesa) === numero);
              const pendiente = Boolean(cuenta && cuenta.aceptado === false);
              const solicitaPago = Boolean(cuenta && cuenta.solicitud_pago);
              const alerta = pendiente || solicitaPago;
              return (
                <button key={numero} type="button" onClick={() => setMesaSeleccionadaCamarero(numero)}
                  style={{ ...estilos.iconoMesa, background: alerta ? "#fff0d6" : cuenta ? "#e5f1e7" : "#f1f1f1", borderColor: alerta ? "#c47a00" : cuenta ? "#174d35" : "#aaa", outline: mesaSeleccionadaCamarero === numero ? "3px solid #c47a00" : "none", animation: alerta ? "parpadeoMesa 1s infinite" : "none" }}>
                  <span style={{ fontSize: "27px" }}>🪑</span>
                  <strong>Mesa {numero}</strong>
                  <small>{solicitaPago ? "SOLICITA PAGO" : pendiente ? "PEDIDO NUEVO" : cuenta ? "OCUPADA" : m?.habilitada ? "DISPONIBLE" : "CERRADA"}</small>
                </button>
              );
            })}
          </div>
          {mesaSeleccionadaCamarero && (
            <section style={estilos.tarjeta}>
              <button style={estilos.botonSecundario} onClick={() => setMesaSeleccionadaCamarero(null)}>← VOLVER A LAS MESAS</button>
              <h2>Mesa {mesaSeleccionadaCamarero}</h2>
              {cuentaSeleccionada ? (
                <>
                  <p><strong>Cuenta #{cuentaSeleccionada.id}</strong></p>
                  <p>Forma de pago: {cuentaSeleccionada.metodo_pago}</p>
                  <h3>Productos</h3>
                  {cuentaSeleccionada.lineas.map((d, index) => <p key={d.id || index}>{d.nombre_producto} × {d.cantidad} — ${Number(d.subtotal || 0).toFixed(2)}</p>)}
                  <h2>Total: ${Number(cuentaSeleccionada.total).toFixed(2)}</h2>
                  {cuentaSeleccionada.solicitud_pago && <p style={{ color: "#9a5b00", fontWeight: "bold" }}>EL CLIENTE HA SOLICITADO PAGAR</p>}
                  {cuentaSeleccionada.aceptado === false ? (
                    <button style={estilos.botonFinal} onClick={() => aceptarPedido(cuentaSeleccionada)}>ACEPTAR PEDIDO</button>
                  ) : <p style={{ color: "#174d35", fontWeight: "bold" }}>✓ PEDIDO ACEPTADO</p>}
                </>
              ) : <p>{mesaActual?.estado === "ocupada" ? "Mesa reservada; todavía no ha enviado productos." : "No hay una cuenta activa en esta mesa."}</p>}
            </section>
          )}
          {mensaje && <p style={estilos.mensaje}>{mensaje}</p>}
        </div>
      </main>
    );
  }

  return (
    <main style={estilos.fondo}>
      <header style={estilos.cabecera}>
        <h1>SACHAMANDA</h1>
        <p>Sabores de nuestra tierra</p>
      </header>

      <div style={estilos.contenedor}>
        <button
          style={estilos.botonSecundario}
          onClick={() => {
            setMostrarAdmin(!mostrarAdmin);
            setMensaje("");
          }}
        >
          ACCESO PERSONAL
        </button>

        {recuperacionPassword ? (
          <section style={estilos.tarjeta}>
            <h2>Crear contraseña de camarero</h2>
            <form onSubmit={guardarNuevaPassword}>
              <label>Nueva contraseña (mínimo 8 caracteres)</label>
              <input
                style={estilos.selector}
                type="password"
                value={nuevaPassword}
                onChange={(e) => setNuevaPassword(e.target.value)}
                minLength={8}
                required
                autoComplete="new-password"
              />
              <button style={estilos.boton} type="submit" disabled={guardandoPassword}>
                {guardandoPassword ? "GUARDANDO..." : "GUARDAR CONTRASEÑA"}
              </button>
            </form>
          </section>
        ) : mostrarAdmin ? (
          <section style={estilos.tarjeta}>
            <h2>Acceso de personal</h2>
            <p>Administrador: jjenterprise0125@gmail.com</p>
            <p>Camarero: jjenterprise0125+camarero@gmail.com</p>

            <form onSubmit={iniciarSesion}>
              <label>Correo electrónico</label>
              <input
                style={estilos.selector}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />

              <label>Contraseña</label>
              <input
                style={estilos.selector}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />

              <button style={estilos.boton} type="submit">
                ENTRAR
              </button>
            </form>

            <button
              style={{ ...estilos.boton, width: "100%", marginTop: "8px" }}
              onClick={enviarEnlaceCrearPasswordCamarero}
            >
              CREAR / RECUPERAR CONTRASEÑA DE CAMARERO
            </button>

            <button
              style={estilos.botonSecundario}
              onClick={() => setMostrarAdmin(false)}
            >
              VOLVER A LA CARTA
            </button>
          </section>
        ) : (
          <>
            <h2>Selecciona tu mesa</h2>
            {tokenMesa ? (
              <p style={estilos.tarjeta}>Mesa {mesa} reservada para esta sesión. Ningún otro cliente puede utilizarla mientras la cuenta esté abierta.</p>
            ) : mesasPublicas.some((m) => m.estado === "abierta") ? (
              <select style={estilos.selector} value="" onChange={async (e) => {
                const numero = e.target.value;
                if (!numero) return;
                setGuardando(true); setMensaje("Reservando mesa " + numero + "...");
                const { data: token, error } = await supabase.rpc("reservar_mesa", { p_numero_mesa: Number(numero) });
                if (error) setMensaje("No se pudo reservar la mesa: " + error.message);
                else {
                  setMesa(String(numero)); setTokenMesa(token);
                  localStorage.setItem("sachamanda_sesion_mesa", JSON.stringify({ mesa: String(numero), token }));
                  setMensaje("Mesa " + numero + " reservada correctamente. Ya puedes realizar tu pedido.");
                  const { data: consumo } = await supabase.rpc("consultar_consumo_mesa", { p_mesa: Number(numero) });
                  setConsumoMesa(consumo || []);
                }
                setGuardando(false);
              }}>
                <option value="">Selecciona y reserva una mesa disponible</option>
                {mesasPublicas.map((m) => <option key={m.numero_mesa} value={m.numero_mesa} disabled={m.estado !== "abierta"}>Mesa {m.numero_mesa}{m.estado === "ocupada" ? " — ocupada" : m.estado === "pendiente_pago" ? " — pendiente de pago" : ""}</option>)}
              </select>
            ) : (
              <p style={estilos.tarjeta}>No hay mesas disponibles. El personal debe activar una mesa o liberar una que esté ocupada.</p>
            )}
            <h2>Nuestra carta</h2>

            <div style={estilos.categorias}>
              {categorias.map((c) => (
                <button
                  key={c}
                  onClick={() => setCategoria(c)}
                  style={{
                    ...estilos.botonCategoria,
                    background: categoria === c ? "#174d35" : "#ddd",
                    color: categoria === c ? "white" : "#222",
                  }}
                >
                  {c}
                </button>
              ))}
            </div>

            {productos
              .filter((p) => p.categoria === categoria && p.disponible)
              .map((p) => (
                <div key={p.id} style={estilos.fila}>
                  <div style={{ flex: 1 }}>
                    <strong>{p.nombre}</strong>
                    <p>${Number(p.precio).toFixed(2)}</p>
                    <small>En tu nuevo pedido: {carrito.find((item) => item.id === p.id)?.cantidad || 0}</small>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap", justifyContent: "flex-end" }}>
                    <button type="button" aria-label={"Restar cantidad de " + p.nombre} style={estilos.botonCantidad} onClick={() => cambiarCantidadCarta(p, -1)}>−</button>
                    <strong style={{ minWidth: "20px", textAlign: "center" }}>{cantidadesCarta[p.id] ?? 0}</strong>
                    <button type="button" aria-label={"Sumar cantidad de " + p.nombre} style={estilos.botonCantidad} onClick={() => cambiarCantidadCarta(p, 1)}>+</button>
                  </div>
                </div>
              ))}

            <section style={estilos.tarjeta}>
              <h2>Tu consumo acumulado</h2>
              {consumoMesa.length > 0 ? (
                <>
                  {consumoMesa.map((item, index) => (
                    <div key={item.nombre_producto + "-" + item.precio_unitario + "-" + index} style={estilos.fila}>
                      <div><strong>{item.nombre_producto}</strong><p>{item.cantidad} × ${Number(item.precio_unitario).toFixed(2)}</p></div>
                      <strong>${Number(item.subtotal).toFixed(2)}</strong>
                    </div>
                  ))}
                  <h2>Total de tu cuenta: ${Number(consumoMesa[0].total_cuenta || 0).toFixed(2)}</h2>
                  <p>Este total incluye todos los pedidos que has realizado en esta mesa.</p>
                </>
              ) : (
                <p>Aún no tienes consumo registrado en esta mesa.</p>
              )}
            </section>

            <h2>Añadir productos</h2>
            <p>Los productos que ya has enviado aparecen en tu consumo acumulado y no se pueden modificar. Aquí puedes preparar un nuevo pedido; todos se sumarán a la misma cuenta de tu mesa.</p>

            {carrito.map((p) => (
              <div key={p.id} style={estilos.fila}>
                <div>
                  <strong>{p.nombre}</strong>
                  <p>
                    ${Number(p.precio).toFixed(2)} × {p.cantidad}
                  </p>
                </div>

                <div style={estilos.controles}>
                  <button onClick={() => cambiarCantidad(p.id, -1)}>
                    −
                  </button>
                  <span>{p.cantidad}</span>
                  <button onClick={() => cambiarCantidad(p.id, 1)}>
                    +
                  </button>
                  <button onClick={() => eliminar(p.id)}>✕</button>
                </div>
              </div>
            ))}

            <h2>Total: ${total.toFixed(2)}</h2>

            <label>Forma de pago</label>
            <select
              style={estilos.selector}
              value={pago}
              onChange={(e) => setPago(e.target.value)}
            >
              <option value="Efectivo">Efectivo</option>
              <option value="Transferencia bancaria">
                Transferencia bancaria
              </option>
            </select>

            <button
              style={estilos.botonFinal}
              onClick={guardarVenta}
              disabled={guardando || carrito.length === 0 || !mesa || !tokenMesa}
            >
              {guardando ? "GUARDANDO..." : "REALIZAR PEDIDO"}
            </button>

            <button style={{ ...estilos.botonFinal, background: "#9a5b00", marginTop: "10px" }} onClick={solicitarPago} disabled={!mesa || !tokenMesa || consumoMesa.length === 0 || mesasPublicas.some((m) => String(m.numero_mesa) === String(mesa) && m.estado === "pendiente_pago")}>
              PAGAR / SOLICITAR CUENTA
            </button>
          </>
        )}

        {mensaje && <p style={estilos.mensaje}>{mensaje}</p>}
      </div>
    </main>
  );
}

const estilos = {
  fondo: {
    minHeight: "100vh",
    background: "#fffaf0",
    color: "#222",
    fontFamily: "Arial, sans-serif",
  },
  cabecera: {
    background: "#174d35",
    color: "white",
    textAlign: "center",
    padding: "20px",
  },
  contenedor: {
    maxWidth: "650px",
    margin: "auto",
    padding: "16px",
  },
  navegacionInferior: {
    position: "fixed",
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 100,
    display: "flex",
    justifyContent: "space-around",
    gap: "4px",
    padding: "8px 6px calc(8px + env(safe-area-inset-bottom))",
    background: "#fffaf0",
    borderTop: "1px solid #d5d0c5",
    boxShadow: "0 -3px 12px rgba(0,0,0,0.10)",
  },
  botonNavegacion: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "3px",
    border: "none",
    borderRadius: "8px",
    padding: "7px 2px",
    fontSize: "11px",
    fontWeight: "bold",
    cursor: "pointer",
  },
  fila: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "10px",
    padding: "12px",
    marginBottom: "8px",
    background: "white",
    borderRadius: "8px",
    border: "1px solid #ddd",
  },
  tarjeta: {
    background: "white",
    padding: "15px",
    marginTop: "15px",
    marginBottom: "15px",
    borderRadius: "8px",
    border: "1px solid #ddd",
  },
  boton: {
    background: "#174d35",
    color: "white",
    border: "none",
    borderRadius: "6px",
    padding: "10px 14px",
    cursor: "pointer",
  },
  rejillaMesas: {
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    gap: "10px",
    marginTop: "15px",
  },
  iconoMesa: {
    minHeight: "105px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "5px",
    border: "2px solid",
    borderRadius: "12px",
    cursor: "pointer",
    color: "#222",
    padding: "8px 4px",
  },
  botonCantidad: {
    width: "34px",
    height: "34px",
    border: "1px solid #174d35",
    borderRadius: "7px",
    background: "#e5f1e7",
    color: "#174d35",
    fontSize: "22px",
    fontWeight: "bold",
    cursor: "pointer",
  },
  botonSecundario: {
    background: "#ddd",
    color: "#222",
    border: "none",
    borderRadius: "6px",
    padding: "10px 14px",
    marginBottom: "12px",
    cursor: "pointer",
  },
  botonCategoria: {
    border: "none",
    borderRadius: "6px",
    padding: "12px 18px",
    cursor: "pointer",
  },
  botonFinal: {
    width: "100%",
    background: "#174d35",
    color: "white",
    border: "none",
    borderRadius: "8px",
    padding: "16px",
    marginTop: "18px",
    fontWeight: "bold",
    cursor: "pointer",
  },
  categorias: {
    display: "flex",
    gap: "8px",
    marginBottom: "15px",
    flexWrap: "wrap",
  },
  selector: {
    display: "block",
    width: "100%",
    boxSizing: "border-box",
    padding: "12px",
    marginTop: "8px",
    marginBottom: "15px",
    borderRadius: "6px",
    border: "1px solid #aaa",
    background: "white",
  },
  controles: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
  },
  mensaje: {
    padding: "12px",
    background: "#e5f1e7",
    borderRadius: "6px",
    overflowWrap: "anywhere",
  },
};
