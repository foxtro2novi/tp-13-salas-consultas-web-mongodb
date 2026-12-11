const express = require("express");
const {
  prepararAreaReservas,
  validarReserva,
} = require("../middleware/reservas");

function crearRouterReservas(controlador) {
  const router = express.Router();

  router.use(prepararAreaReservas);

  router.get("/", controlador.listar);
  router.get("/nueva", controlador.mostrarFormulario);
  router.get("/:id/editar", controlador.mostrarEdicion);
  router.post("/:id/editar", controlador.guardarEdicion);
  router.get("/:id/estado", controlador.mostrarCambioParcial);
  router.post("/:id/estado", controlador.guardarCambioParcial);
  router.get("/:id/eliminar", controlador.mostrarEliminacion);
  router.post("/:id/eliminar", controlador.eliminarWeb);
  router.get("/:id", controlador.mostrarDetalle);
  router.post("/", validarReserva, controlador.crear);

  return router;
}

module.exports = { crearRouterReservas };
