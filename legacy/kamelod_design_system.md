---
name: "Kamelod"
description: "Sistema de diseño técnico y de alta precisión para plataformas AI SaaS web y móviles, basado en la regla cromática 60-30-10 con Blanco Polar, Azul Glaciar y Rojo Racing."
---

## Overview

Kamelod es un sistema de diseño concebido para productos **AI SaaS** multiplataforma (web de escritorio y aplicaciones móviles) que combinan flujos de trabajo inteligentes, paneles de análisis en tiempo real y asistentes conversacionales. La personalidad de la marca es **precisa, ágil y confiable**: transmite claridad técnica sin frialdad excesiva y reserva el impacto visual únicamente para las decisiones críticas del usuario.

El estilo visual parte del **minimalismo técnico moderno** con capas tonales limpias, jerarquía tipográfica nítida y una disciplina cromática estricta bajo la proporción **60-30-10**: amplios lienzos neutros que reducen la fatiga visual en sesiones prolongadas, superficies estructurales frías que organizan la información de IA, y un acento de alta energía reservado para acciones primarias y alertas clave.

## Colors

La arquitectura cromática aplica la regla **60-30-10** de forma estricta tanto en modo claro como en las superficies de marca:

- **60% Principal — Blanco Polar (`#F1F3F4`):** Lienzo base, fondos de página y áreas de lectura continua. Aporta amplitud, descanso visual y separación limpia frente a las tarjetas blancas (`#FFFFFF`).
- **30% Secundario — Azul Glaciar (`#9CC6E0`):** Contenedores de contexto, navegación activa, tarjetas de estado de IA, chips informativos y bloques de soporte estructural. En texto sobre Azul Glaciar se usa siempre `#001E2C` para garantizar contraste WCAG AA.
- **10% Acento — Rojo Racing (`#E4002B`):** Reservado exclusivamente para llamadas a la acción principales (ej. ejecutar flujo, generar, confirmar), indicadores de estado crítico y focos de atención inmediatos. Nunca debe usarse como fondo de grandes áreas ni competir con el 60% principal.
- **Modo Oscuro AMOLED:** Utiliza negro puro (`#000000`) como lienzo base para máximo contraste y ahorro energético en pantallas OLED, combinado con contenedores ultraprofundos (`#0B0D0E`) y los mismos acentos Azul Glaciar y Rojo Racing.

```yaml
colors:
  blanco-polar: "#F1F3F4"
  azul-glaciar: "#9CC6E0"
  rojo-racing: "#E4002B"
  accent: "#E4002B"
  on-accent: "#FFFFFF"
  success: "#146C2E"
  on-success: "#FFFFFF"
  warning: "#8C5000"
  on-warning: "#FFFFFF"
  error: "#BA1A1A"
  on-error: "#FFFFFF"
  outline: "#747879"
  outline-variant: "#C4C7C8"
  glaciar-10: "#001E2C"
  glaciar-20: "#003549"
  glaciar-30: "#1F4B61"
  glaciar-90: "#C3E8FF"
  glaciar-95: "#E3F3FF"
  polar-10: "#191C1D"
  polar-20: "#2E3132"
  polar-30: "#444748"
  polar-95: "#EFF1F2"
  polar-99: "#FBFCFD"
  racing-90: "#FFDAD7"
  racing-95: "#FFEDEB"
  light:
    surface: "#F1F3F4"
    surface-container: "#FFFFFF"
    surface-container-low: "#FBFCFD"
    surface-container-high: "#E1E3E4"
    on-surface: "#191C1D"
    on-surface-variant: "#444748"
    primary: "#F1F3F4"
    on-primary: "#191C1D"
    secondary: "#9CC6E0"
    on-secondary: "#001E2C"
    secondary-container: "#E3F3FF"
    on-secondary-container: "#001E2C"
  dark:
    surface: "#000000"
    surface-container: "#0B0D0E"
    surface-container-low: "#000000"
    surface-container-high: "#16191B"
    on-surface: "#F1F3F4"
    on-surface-variant: "#C4C7C8"
    primary: "#F1F3F4"
    on-primary: "#000000"
    secondary: "#9CC6E0"
    on-secondary: "#001E2C"
    secondary-container: "#003549"
    on-secondary-container: "#E3F3FF"
```

## Typography

La jerarquía tipográfica combina tres familias de Google Fonts optimizadas para lectura técnica y densidad SaaS:

- **Wix Madefor Display** para titulares y métricas destacadas (`display-*` y `headline-*`), con trazo geométrico limpio y alto impacto en pantallas web y móviles.
- **Instrument Sans** para cuerpo de texto, etiquetas, controles y respuestas de IA (`title-*`, `body-*`, `label-*`), elegida por su legibilidad sostenida en tamaños pequeños y alta densidad de datos.
- **Source Code Pro** para prompts, tokens, identificadores, código y salidas estructuradas (`mono-*`).

Todos los niveles superiores a `32px` incluyen su variante `-mobile` (`<= 32px`) para mantener la proporción en pantallas de 390px.

```yaml
typography:
  display-lg:
    fontFamily: "Wix Madefor Display"
    fontSize: 44px
    fontWeight: 700
    lineHeight: 52px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Wix Madefor Display"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Wix Madefor Display"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.25px
  headline-lg-mobile:
    fontFamily: "Wix Madefor Display"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.2px
  headline-md:
    fontFamily: "Wix Madefor Display"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 30px
    letterSpacing: -0.15px
  title-lg:
    fontFamily: "Instrument Sans"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: 0px
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
  mono-md:
    fontFamily: "Source Code Pro"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
```

## Layout & Spacing

El sistema emplea una retícula híbrida sobre una escala estricta de **4px / 8px**:

- **Móvil (`< 640px`):** Retícula fluida de 4 columnas con márgenes laterales de `16px` y medianil (`gutter`) de `12px`. Los paneles laterales se transforman en cajones inferiores o vistas apiladas.
- **Tablet (`640px – 1023px`):** Retícula fluida de 8 columnas con márgenes de `24px` y medianil de `16px`.
- **Web / Desktop (`>= 1024px`):** Retícula de 12 columnas con ancho máximo de contenido de `1280px` (o fluido en vistas de workspace/canvas de IA), barra lateral fija de `260px` y medianil de `24px`.

El espaciado interno de los componentes (`4px`, `8px`, `12px`, `16px`) se mantiene separado de los ritmos de sección (`24px`, `32px`, `48px`) para preservar la claridad estructural.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 24px
```

## Elevation & Depth

La jerarquía espacial se resuelve mediante **capas tonales y bordes sutiles** en lugar de sombras pesadas:

- **Nivel 0 (Lienzo):** `Blanco Polar` (`#F1F3F4`) como fondo general de la aplicación.
- **Nivel 1 (Contenedores y tarjetas):** Blanco puro (`#FFFFFF`) con borde de `1px` en `outline-variant` (`#C4C7C8` al 60% de opacidad) para separar módulos de datos sin ruido visual.
- **Nivel 2 (Superficies destacadas / IA):** `Azul Glaciar` (`#9CC6E0`) o `glaciar-95` (`#E3F3FF`) para bloques de sugerencias, contexto del modelo o elementos seleccionados.
- **Nivel 3 (Modales y menús flotantes):** Superficie `#FFFFFF` con borde `1px` en `outline-variant` y sombra ambiental muy difusa (`0 8px 24px rgba(25, 28, 29, 0.08)`).

## Shapes

El lenguaje de formas equilibra precisión técnica con cercanía operativa mediante radios contenidos:

- Controles compactos, badges técnicos e inputs: `4px` (`sm`) a `8px` (`DEFAULT`).
- Tarjetas de métricas, bloques de respuesta de IA y paneles: `12px` (`md`) a `16px` (`lg`).
- Diálogos principales y contenedores destacados: `24px` (`xl`).
- Chips de filtro, avatares y botones píldora de acción rápida: `9999px` (`full`).

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

El movimiento es **rápido, seco y funcional**, inspirado en la respuesta inmediata de herramientas de ingeniería:

- Las micro-interacciones locales (hover, focus, toggles, selección de chips) ocurren en `100ms` para transmitir respuesta instantánea.
- La entrada de paneles, respuestas de IA y modales dura `220ms` con desaceleración suave (`cubic-bezier(0.2, 0, 0, 1)`), mientras que la salida se acorta a `140ms`.
- Se respeta estrictamente `prefers-reduced-motion` y solo se animan propiedades compuestas (`transform`, `opacity`).

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 140ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

La voz de Kamelod es **directa, precisa y orientada a la acción**. Evita adjetivos vacíos o promesas grandilocuentes y explica con claridad qué está haciendo el sistema en cada paso.

- **Capitalización:** Estilo oración (*Sentence case*) en títulos, botones, pestañas y etiquetas de formulario.
- **Etiquetas de acción:** Verbos específicos orientados al resultado (`Generar resumen`, `Ejecutar flujo`, `Exportar datos`) en lugar de genéricos como `Aceptar` o `Enviar`.
- **Estados vacíos y de error:** Todo estado vacío indica qué puede hacer el usuario a continuación; todo mensaje de error explica la causa probable y ofrece una acción de recuperación inmediata.
- **Datos y unidades:** Números tabulares en métricas, porcentajes con un decimal máximo cuando sea relevante y tiempos relativos concisos (`hace 2 min`, `hoy, 14:30`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html`: `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html`: `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html`: `input-field-text`, `input-field-icon`
- **Typography** → `@components/typography.html`: `typography-display`, `typography-body`, `typography-label`
