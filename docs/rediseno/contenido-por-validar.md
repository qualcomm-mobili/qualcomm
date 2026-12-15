# Contenido por validar con el cliente

Nada de la primera tabla está publicado como afirmación sin respaldo: o falta por completo, o sale de contenido que ya
existía y conviene confirmar.

## Publicado: confirmar

| Dónde | Qué dice | Por qué confirmarlo |
|---|---|---|
| `/showroom/` (mapa) | Ahora busca la dirección publicada: Prolongación Ruiz Cortines 2941, Guadalupe | El mapa anterior buscaba "Mobiset" y marcaba otro negocio en Av. Alfonso Reyes 214, Contry, Monterrey. Google ubica el número con C.P. 67113; el sitio dice 67114. Confirmar el punto exacto |
| Home, `/qualcomm/`, `/empresas/` | "24 años" | El sitio también decía "más de 15 años"; se unificó a 24. Falta el año de fundación para que no quede viejo |
| `/empresas/` → Cómo trabajamos | Diagnóstico y asesoría → propuesta → fabricación → entrega e instalación | El orden viene del encargo. Confirmar que así trabajan, también con el mobiliario italiano |
| Home y `/empresas/` → Italiano o nacional | "Para distintos espacios y presupuestos. También se pueden combinar" | Viene del encargo; no hay precios que lo respalden |
| `/empresas/` → Preguntas | "Fabricamos según tus requerimientos", "¿Puedo ver los muebles antes de decidir? Sí, en el showroom" | Confirmar el alcance: qué se fabrica a medida y qué hay en exhibición |
| `/empresas/` → Proyectos | Plaza Nacional entre los proyectos corporativos | Pedido en el encargo, pero sus fotos son de un salón de belleza |
| `/showroom/` | "Agenda tu visita" | No se sabe si hace falta cita; no se publicaron horarios |
| Mensaje de éxito de los formularios | "responder a la brevedad posible" | Texto original; definir un tiempo real si se quiere prometer |
| `/recepciones/` | "cinco modelos" | Texto original; comparar con los productos publicados |
| `/aviso-de-privacidad/` | Última actualización: 29/Oct/2015 | No menciona Resend, Google Tag Manager ni los formularios nuevos, incluido el de WhatsApp, que pide nombre y teléfono antes de abrir la conversación. Revisarlo con un abogado |

## Falta: no se publicó

- Tiempos de fabricación y entrega.
- Garantías.
- Cobertura (¿solo Nuevo León o todo el país?) y costo de flete e instalación.
- Pedido mínimo, anticipos, formas de pago y facturación.
- Nombres de clientes, testimonios y cifras (metros, puestos instalados).
- Horario del showroom y de atención.
- **PDF del catálogo:** no existe en el sitio. `/descargar-catalogo/` registra la solicitud y alguien tiene que enviarlo.
- **Número de WhatsApp:** `src/content/site.json` → `whatsapp.number` (con lada: `52…`). Vacío = sin botones de WhatsApp.
- Fotos grandes de proyectos: casi todas miden 800 px; por eso el hero de la Home usa la portada de mobiliario italiano.
