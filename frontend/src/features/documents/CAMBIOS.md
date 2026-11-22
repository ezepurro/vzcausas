# Modelos formales — registro de cambios

Cambios sobre las pantallas de modelos formales que no salen del prototipo ni
del contrato.

---

## 2026-11-08 — "Descargar" a todo el ancho en el teléfono

**Pedido:** del equipo (Facundo Fiorani), dentro del repaso del responsive de
toda la aplicación (rama `refactor/front`). Debajo de 721 px el botón
"Descargar" de cada modelo ocupa el ancho de la tarjeta y mide 40 px de
alto, como la acción que cierra una ficha de listado. Arriba nada cambia.
Archivo: `src/styles/documents.css`, bloque "teléfono" al final. Verificado en
el navegador a 375 px con los mocks (fuero Penal, como `fvazquez`).

---

## 2026-10-29 — Textos de la página y de "Registrar modelo formal"

**Pedido:** Luciano Cipolla. Los textos del prototipo parecían notas para el
equipo, y el de la página no era del todo cierto.

**Antes (prototipo):**

- Bajo el título de la página: "Los escritos tipo del estudio. Al registrar
  una causa, los modelos vigentes del fuero se copian a su carpeta en Drive."
- Bajo el título de "Registrar modelo formal": "Los modelos se copian a la
  carpeta de cada causa nueva de los fueros elegidos."

**Ahora:**

- Página (`DocumentTemplatesPage`): "Los escritos tipo del estudio, por fuero.
  Los que estén marcados para copiar se suman a la carpeta en Drive de cada
  causa nueva."
- "Registrar modelo formal" (`DocumentTemplateFormModal`): "Subí el modelo en
  Word (.docx, hasta 10 MB) y elegí los fueros en los que se usa."

No se copian todos los modelos vigentes del fuero: sólo los marcados para
copiar (`copyToNewCases`), y sólo si al registrar la causa queda tildado
"Copiar modelos" (HU40). El texto del diálogo repetía la casilla "Copiar en las
causas nuevas de los fueros elegidos" y quedaba mal con ella destildada; ahora
dice qué archivo se sube (CA-34.10).

Falta pedir el mismo cambio en el prototipo.

---

## 2026-11-14 — "Modificar modelo formal" y "Dar de baja el modelo" (HU36, HU37)

**Decisión:** Facundo Fiorani, al programar las dos historias. Lo que manda el
contrato sobre el prototipo (los fueros como lista, D-125; sin "Reactivar" ni
modelos dados de baja en la lista, D-126) no va acá: está en
`API_CONTRACT_V6.md` §3.10.

**Antes (prototipo):**

- "Archivo del modelo" es obligatorio y dice "Reemplazar el archivo crea una
  versión nueva; la anterior queda en el historial."

**Ahora:**

- En "Modificar modelo formal" el archivo es opcional (sin asterisco). Se ve
  el archivo actual ("Archivo actual") hasta que se elija otro, y la nota dice
  "Opcional. Si subís otro, el anterior pasa a la Papelera del estudio en
  Drive." En V6 no hay historial de versiones: el archivo reemplazado se mueve
  a la `Papelera` y no se consulta por la API.

Falta pedir el mismo cambio en el prototipo.

---

## 2026-11-22 — "Registrar modelo" propone el nombre con el del archivo

**Pedido:** Luciano Cipolla. No está en el prototipo.

**Ahora:** en "Registrar modelo formal", al elegir el archivo, "Nombre del
modelo" se completa con el nombre del archivo sin `.docx`, cortado a 150
caracteres (`changeTemplateFile`, `utils/templateNameFromFile.ts`). Sólo
saca la extensión: no cambia guiones ni guiones bajos.

- Si el nombre está vacío, o sigue siendo el que puso el sistema con el
  archivo anterior, se pisa: al cambiar de archivo, el nombre cambia con él.
- Si la persona escribió el nombre (antes o después de elegir el archivo),
  no se toca.
- Quitar el archivo no borra el nombre.
- En "Modificar modelo formal" no se aplica: el nombre arranca con el del
  modelo.

Tests: `unit/documents/templateNameFromFile.test.ts` y
`components/documents/DocumentTemplatesPage.test.tsx`.
