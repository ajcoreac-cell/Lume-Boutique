import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import {
  Search, MessageCircle, Play, X, ChevronLeft, ChevronRight,
  ShoppingCart, Plus, Minus, Trash2, Lock
} from 'lucide-react';

const WHATSAPP_NUMBER = '50582788092';
const STORE_NAME = 'Lumé Boutique';

export default function Catalogo() {
  const [productos, setProductos] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [categoriaActiva, setCategoriaActiva] = useState('todas');
  const [busqueda, setBusqueda] = useState('');
  const [ordenCatalogo, setOrdenCatalogo] = useState('destacados');
  const [cargando, setCargando] = useState(true);
  const [productoModal, setProductoModal] = useState(null);
  const [mediaIndex, setMediaIndex] = useState(0);
  const [tallaSel, setTallaSel] = useState('');
  const [colorSel, setColorSel] = useState('');
  const [errorTalla, setErrorTalla] = useState(false);

  // Carrito de compra
  const [carrito, setCarrito] = useState([]);
  const [carritoAbierto, setCarritoAbierto] = useState(false);

  // Banner de artículos destacados
  const [bannerIndex, setBannerIndex] = useState(0);
  const destacados = productos.filter((p) => p.destacado);

  useEffect(() => {
    cargarDatos();
  }, []);

  useEffect(() => {
    if (destacados.length <= 1) return;
    const timer = setInterval(() => {
      setBannerIndex((i) => (i + 1) % destacados.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [destacados.length]);

  async function cargarDatos() {
    setCargando(true);
    const [{ data: cats }, { data: prods, error: errProds }] = await Promise.all([
      supabase.from('categorias').select('*').order('nombre', { ascending: true }),
      supabase
        .from('productos')
        .select('*, categorias(nombre), producto_media(*)')
        .eq('activo', true)
        .order('destacado', { ascending: false })
        .order('nombre', { ascending: true }),
    ]);

    if (errProds) {
      alert('Error cargando productos: ' + errProds.message);
    }
    if (cats) setCategorias(cats);
    if (prods) {
      const ordenados = prods.map((p) => ({
        ...p,
        producto_media: (p.producto_media || []).sort((a, b) => a.orden - b.orden),
      }));
      setProductos(ordenados);
    }
    setCargando(false);
  }

  function abrirModal(prod) {
    setProductoModal(prod);
    setMediaIndex(0);
    setTallaSel(prod.tallas?.length === 1 ? prod.tallas[0] : '');
    setColorSel(prod.colores?.length === 1 ? prod.colores[0] : '');
    setErrorTalla(false);
  }

  function agregarAlCarrito(prod, talla, color) {
    if (prod.tallas?.length > 1 && !talla) {
      setErrorTalla(true);
      return;
    }

    const clave = `${prod.id}|${talla || ''}|${color || ''}`;
    setCarrito((prev) => {
      const existe = prev.find((i) => i.clave === clave);
      if (existe) {
        return prev.map((i) => (i.clave === clave ? { ...i, cantidad: i.cantidad + 1 } : i));
      }
      return [
        ...prev,
        {
          clave,
          id: prod.id,
          codigo: prod.codigo || '',
          nombre: prod.nombre,
          precio: Number(prod.precio_venta),
          talla: talla || '',
          color: color || '',
          cantidad: 1,
          imagen: prod.producto_media?.[0]?.tipo === 'imagen' ? prod.producto_media[0].url : null,
        },
      ];
    });

    setProductoModal(null);
    setCarritoAbierto(true);
  }

  function cambiarCantidadCarrito(clave, delta) {
    setCarrito((prev) =>
      prev
        .map((i) => (i.clave === clave ? { ...i, cantidad: i.cantidad + delta } : i))
        .filter((i) => i.cantidad > 0)
    );
  }

  function eliminarDelCarrito(clave) {
    setCarrito((prev) => prev.filter((i) => i.clave !== clave));
  }

  const totalItemsCarrito = carrito.reduce((s, i) => s + i.cantidad, 0);
  const totalCarrito = carrito.reduce((s, i) => s + i.precio * i.cantidad, 0);

  function enviarCarritoWhatsApp() {
    if (carrito.length === 0) return;

    const lineas = carrito.map((i, idx) => {
      const extras = [
        i.codigo ? `Cód: ${i.codigo}` : null,
        i.talla ? `Talla: ${i.talla}` : null,
        i.color ? `Color: ${i.color}` : null,
      ].filter(Boolean).join(', ');
      return `${idx + 1}. *${i.nombre}*${extras ? ` (${extras})` : ''}\n   Cant: ${i.cantidad} × C$ ${i.precio.toFixed(2)} = C$ ${(i.precio * i.cantidad).toFixed(2)}`;
    });

    const mensaje = `¡Hola ${STORE_NAME}! Me interesan estas prendas de mi carrito:\n\n${lineas.join('\n\n')}\n\n*Total estimado: C$ ${totalCarrito.toFixed(2)}*\n\n¿Están disponibles?`;
    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(mensaje)}`, '_blank');
  }

  const filtrados = [...productos]
    .filter((p) => {
      const q = busqueda.trim().toLowerCase();
      const coincideCat = categoriaActiva === 'todas' || p.categoria_id === categoriaActiva;
      const coincideBusq =
        !q ||
        (p.nombre || '').toLowerCase().includes(q) ||
        (p.codigo || '').toLowerCase().includes(q);
      return coincideCat && coincideBusq;
    })
    .sort((a, b) => {
      switch (ordenCatalogo) {
        case 'az':
          return (a.nombre || '').localeCompare(b.nombre || '');
        case 'za':
          return (b.nombre || '').localeCompare(a.nombre || '');
        case 'recientes':
          return new Date(b.creado_en) - new Date(a.creado_en);
        case 'precio_asc':
          return (Number(a.precio_venta) || 0) - (Number(b.precio_venta) || 0);
        case 'precio_desc':
          return (Number(b.precio_venta) || 0) - (Number(a.precio_venta) || 0);
        case 'destacados':
        default:
          if (Boolean(b.destacado) !== Boolean(a.destacado)) {
            return b.destacado ? 1 : -1;
          }
          return (a.nombre || '').localeCompare(b.nombre || '');
      }
    });

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-stone-200">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/logo.png"
              alt={STORE_NAME}
              className="h-9 w-auto object-contain rounded-lg shrink-0"
            />
            <h1 className="text-lg sm:text-xl font-bold tracking-tight truncate">{STORE_NAME}</h1>
          </div>

          <button
            onClick={() => setCarritoAbierto(true)}
            className="relative p-2.5 rounded-full bg-stone-900 text-white hover:bg-stone-800 transition shrink-0"
            title="Ver carrito"
          >
            <ShoppingCart className="w-5 h-5" />
            {totalItemsCarrito > 0 && (
              <span className="absolute -top-1 -right-1 bg-rose-600 text-white text-[11px] font-bold w-5 h-5 rounded-full flex items-center justify-center">
                {totalItemsCarrito}
              </span>
            )}
          </button>
        </div>

        <div className="max-w-6xl mx-auto px-4 pb-3 space-y-3">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1 sm:max-w-xs min-w-0">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar prenda o código..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-sm bg-stone-100 rounded-full focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>
            <select
              value={ordenCatalogo}
              onChange={(e) => setOrdenCatalogo(e.target.value)}
              className="px-3 py-2 text-sm bg-stone-100 rounded-full focus:outline-none focus:ring-2 focus:ring-rose-500 shrink-0"
            >
              <option value="destacados">Destacados (A–Z)</option>
              <option value="az">Nombre (A–Z)</option>
              <option value="za">Nombre (Z–A)</option>
              <option value="recientes">Más recientes</option>
              <option value="precio_asc">Precio: menor a mayor</option>
              <option value="precio_desc">Precio: mayor a menor</option>
            </select>
          </div>

          <div className="flex gap-2 overflow-x-auto no-scrollbar">
            <button
              onClick={() => setCategoriaActiva('todas')}
              className={`px-4 py-1.5 rounded-full text-sm whitespace-nowrap transition ${
                categoriaActiva === 'todas'
                  ? 'bg-stone-900 text-white'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              Todas
            </button>
            {categorias.map((c) => (
              <button
                key={c.id}
                onClick={() => setCategoriaActiva(c.id)}
                className={`px-4 py-1.5 rounded-full text-sm whitespace-nowrap transition ${
                  categoriaActiva === c.id
                    ? 'bg-stone-900 text-white'
                    : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                }`}
              >
                {c.nombre}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Contenido principal */}
      <main className="max-w-6xl mx-auto px-4 py-6">
        {/* Banner de artículos destacados */}
        {destacados.length > 0 && (() => {
          const item = destacados[bannerIndex % destacados.length];
          const portada = item.producto_media?.[0];
          return (
            <div
              onClick={() => abrirModal(item)}
              className="relative mb-6 rounded-2xl overflow-hidden bg-stone-900 text-white shadow-md cursor-pointer h-48 sm:h-64 flex items-center"
            >
              {portada && (
                portada.tipo === 'video' ? (
                  <video
                    src={portada.url}
                    muted
                    loop
                    autoPlay
                    playsInline
                    className="absolute inset-0 w-full h-full object-cover opacity-55"
                  />
                ) : (
                  <img
                    src={portada.url}
                    alt={item.nombre}
                    className="absolute inset-0 w-full h-full object-cover opacity-55"
                  />
                )
              )}
              <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/45 to-transparent" />

              <div className="relative z-10 p-5 sm:p-8 max-w-md space-y-1.5 text-left">
                <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-600 text-white shadow">
                  ★ Destacado
                </span>
                <h2 className="text-xl sm:text-3xl font-bold leading-tight line-clamp-2 text-white drop-shadow-md">
                  {item.nombre}
                </h2>
                <p className="text-lg sm:text-xl font-bold text-amber-300 drop-shadow-md">
                  C$ {Number(item.precio_venta).toFixed(2)}
                </p>
                <span className="inline-block mt-1 text-xs font-semibold underline text-white drop-shadow">
                  Ver prenda →
                </span>
              </div>

              {destacados.length > 1 && (
                <>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setBannerIndex((i) => (i === 0 ? destacados.length - 1 : i - 1));
                    }}
                    className="absolute left-2 top-1/2 -translate-y-1/2 z-10 bg-black/40 hover:bg-black/60 p-1.5 rounded-full text-white"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setBannerIndex((i) => (i + 1) % destacados.length);
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 z-10 bg-black/40 hover:bg-black/60 p-1.5 rounded-full text-white"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-10 flex gap-1.5">
                    {destacados.map((_, idx) => (
                      <button
                        key={idx}
                        onClick={(e) => {
                          e.stopPropagation();
                          setBannerIndex(idx);
                        }}
                        className={`h-1.5 rounded-full transition-all ${
                          idx === bannerIndex % destacados.length ? 'w-5 bg-white' : 'w-1.5 bg-white/50'
                        }`}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>
          );
        })()}

        {/* Grid de productos */}
        {cargando ? (
          <div className="text-center py-20 text-stone-500">Cargando catálogo...</div>
        ) : filtrados.length === 0 ? (
          <div className="text-center py-20 text-stone-500">No se encontraron prendas.</div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {filtrados.map((prod) => {
              const portada = prod.producto_media?.[0];
              const tieneVideo = prod.producto_media?.some((m) => m.tipo === 'video');

              return (
                <div
                  key={prod.id}
                  onClick={() => abrirModal(prod)}
                  className="bg-white rounded-2xl overflow-hidden shadow-sm border border-stone-200/70 cursor-pointer group hover:shadow-md transition"
                >
                  <div className="relative aspect-[3/4] bg-stone-100 overflow-hidden">
                    {portada ? (
                      portada.tipo === 'video' ? (
                        <video
                          src={portada.url}
                          muted
                          loop
                          autoPlay
                          playsInline
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <img
                          src={portada.url}
                          alt={prod.nombre}
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                        />
                      )
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-stone-400 text-xs">
                        Sin foto
                      </div>
                    )}

                    {tieneVideo && (
                      <span className="absolute top-2 right-2 bg-black/60 text-white p-1.5 rounded-full">
                        <Play className="w-3.5 h-3.5 fill-white" />
                      </span>
                    )}

                    {prod.stock <= 0 && (
                      <span className="absolute top-2 left-2 bg-stone-900/80 text-white text-xs px-2.5 py-1 rounded-full">
                        Agotado
                      </span>
                    )}
                  </div>

                  <div className="p-3 text-left">
                    <p className="text-[11px] text-stone-400 truncate">
                      {prod.categorias?.nombre || 'General'}
                      {prod.codigo ? ` · ${prod.codigo}` : ''}
                    </p>
                    <h2 className="font-semibold text-sm line-clamp-2 leading-snug mt-0.5 min-h-[2.5rem]">
                      {prod.nombre}
                    </h2>
                    <div className="flex items-center justify-between mt-2">
                      <span className="font-bold text-rose-600">
                        C$ {Number(prod.precio_venta).toFixed(0)}
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (prod.tallas?.length > 1) {
                            abrirModal(prod);
                          } else {
                            agregarAlCarrito(prod, prod.tallas?.[0], prod.colores?.[0]);
                          }
                        }}
                        className="p-2 bg-stone-900 text-white rounded-full hover:bg-stone-700 transition"
                        title={prod.tallas?.length > 1 ? 'Elegir talla' : 'Agregar al carrito'}
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Pie de página */}
      <footer className="max-w-6xl mx-auto px-4 py-8 mt-8 border-t border-stone-200 flex items-center justify-between text-xs text-stone-400">
        <span>© {new Date().getFullYear()} {STORE_NAME}</span>
        <Link to="/admin" className="flex items-center gap-1 hover:text-stone-700 transition">
          <Lock className="w-3.5 h-3.5" />
          Admin
        </Link>
      </footer>

      {/* Modal de detalle del producto */}
      {productoModal && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onClick={() => setProductoModal(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden grid md:grid-cols-2 max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative bg-black flex items-center justify-center min-h-[300px]">
              {productoModal.producto_media?.length > 0 ? (
                <>
                  {productoModal.producto_media[mediaIndex].tipo === 'video' ? (
                    <video
                      src={productoModal.producto_media[mediaIndex].url}
                      controls
                      autoPlay
                      loop
                      playsInline
                      className="w-full h-full max-h-[450px] object-contain"
                    />
                  ) : (
                    <img
                      src={productoModal.producto_media[mediaIndex].url}
                      alt={productoModal.nombre}
                      className="w-full h-full max-h-[450px] object-contain"
                    />
                  )}
                  {productoModal.producto_media.length > 1 && (
                    <>
                      <button
                        onClick={() =>
                          setMediaIndex((i) => (i === 0 ? productoModal.producto_media.length - 1 : i - 1))
                        }
                        className="absolute left-2 bg-white/80 p-1.5 rounded-full"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                      <button
                        onClick={() =>
                          setMediaIndex((i) => (i === productoModal.producto_media.length - 1 ? 0 : i + 1))
                        }
                        className="absolute right-2 bg-white/80 p-1.5 rounded-full"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                    </>
                  )}
                </>
              ) : (
                <span className="text-white/50 text-sm">Sin multimedia</span>
              )}
            </div>

            <div className="p-5 flex flex-col justify-between overflow-y-auto text-left">
              <div>
                <div className="flex justify-between items-start">
                  <div>
                    <p className="text-xs text-stone-400">
                      {productoModal.categorias?.nombre || 'General'}
                      {productoModal.codigo ? ` · Cód: ${productoModal.codigo}` : ''}
                    </p>
                    <h2 className="text-xl font-bold mt-0.5">{productoModal.nombre}</h2>
                  </div>
                  <button onClick={() => setProductoModal(null)} className="p-1 rounded-full hover:bg-stone-100">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <p className="text-2xl font-bold text-rose-600 mt-3">
                  C$ {Number(productoModal.precio_venta).toFixed(2)}
                </p>

                {productoModal.descripcion && (
                  <p className="text-sm text-stone-600 mt-3">{productoModal.descripcion}</p>
                )}

                {productoModal.tallas?.length > 0 && (
                  <div className="mt-4">
                    <p className="text-xs font-semibold text-stone-500 mb-1.5">
                      Talla {productoModal.tallas.length > 1 ? '(elige una):' : ':'}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {productoModal.tallas.map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => {
                            setTallaSel(t);
                            setErrorTalla(false);
                          }}
                          className={`px-3 py-1 rounded-lg text-sm border transition ${
                            tallaSel === t
                              ? 'bg-stone-900 text-white border-stone-900'
                              : errorTalla
                                ? 'border-red-400 text-red-600'
                                : 'border-stone-300 hover:border-stone-500'
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                    {errorTalla && (
                      <p className="text-xs text-red-600 mt-1.5">
                        Selecciona una talla antes de agregar al carrito.
                      </p>
                    )}
                  </div>
                )}

                {productoModal.colores?.length > 0 && (
                  <div className="mt-4">
                    <p className="text-xs font-semibold text-stone-500 mb-1.5">Color:</p>
                    <div className="flex flex-wrap gap-2">
                      {productoModal.colores.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setColorSel(c)}
                          className={`px-3 py-1 rounded-lg text-sm border ${
                            colorSel === c
                              ? 'bg-stone-900 text-white border-stone-900'
                              : 'border-stone-300 hover:border-stone-500'
                          }`}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <button
                onClick={() => agregarAlCarrito(productoModal, tallaSel, colorSel)}
                className="w-full mt-6 py-3 bg-stone-900 hover:bg-stone-800 text-white font-semibold rounded-xl flex items-center justify-center gap-2 transition"
              >
                <ShoppingCart className="w-5 h-5" />
                Agregar al carrito
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Panel deslizable del Carrito */}
      {carritoAbierto && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-black/40" onClick={() => setCarritoAbierto(false)} />
          <aside className="relative bg-white w-80 max-w-[90%] h-full shadow-2xl flex flex-col">
            <div className="p-4 border-b border-stone-200 flex items-center justify-between">
              <h2 className="font-bold text-lg flex items-center gap-2">
                <ShoppingCart className="w-5 h-5" /> Tu carrito ({totalItemsCarrito})
              </h2>
              <button onClick={() => setCarritoAbierto(false)} className="p-1 rounded-full hover:bg-stone-100">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 text-left">
              {carrito.length === 0 ? (
                <p className="text-center text-sm text-stone-400 mt-10">Tu carrito está vacío.</p>
              ) : (
                carrito.map((item) => (
                  <div key={item.clave} className="flex gap-3 p-2.5 rounded-xl border border-stone-200">
                    {item.imagen && (
                      <img src={item.imagen} alt="" className="w-14 h-16 object-cover rounded-lg shrink-0" />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm truncate">{item.nombre}</p>
                      <p className="text-xs text-stone-500">
                        {[
                          item.codigo && `Cód: ${item.codigo}`,
                          item.talla && `Talla: ${item.talla}`,
                          item.color && `Color: ${item.color}`,
                        ]
                          .filter(Boolean)
                          .join(' · ') || 'Estándar'}
                      </p>
                      <p className="text-sm font-bold text-rose-600 mt-1">
                        C$ {(item.precio * item.cantidad).toFixed(2)}
                      </p>
                      <div className="flex items-center justify-between mt-2">
                        <div className="flex items-center border rounded-lg">
                          <button
                            onClick={() => cambiarCantidadCarrito(item.clave, -1)}
                            className="p-1 hover:bg-stone-100"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-2.5 text-xs font-medium">{item.cantidad}</span>
                          <button
                            onClick={() => cambiarCantidadCarrito(item.clave, 1)}
                            className="p-1 hover:bg-stone-100"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <button
                          onClick={() => eliminarDelCarrito(item.clave)}
                          className="p-1 text-red-500 hover:bg-red-50 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="p-4 border-t border-stone-200 space-y-3">
              <div className="flex justify-between items-center font-bold text-base">
                <span>Total estimado:</span>
                <span className="text-rose-600">C$ {totalCarrito.toFixed(2)}</span>
              </div>
              <button
                onClick={enviarCarritoWhatsApp}
                disabled={carrito.length === 0}
                className="w-full py-3 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-white font-semibold rounded-xl flex items-center justify-center gap-2 transition"
              >
                <MessageCircle className="w-5 h-5" />
                Consultar por WhatsApp
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
