const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { getDb } = require('../db/connection');
const { ApiError } = require('../utils/ApiError');
const { authenticate } = require('../middlewares/auth');
const { authorize } = require('../middlewares/authorize');
const { asyncHandler, requireNonEmptyString } = require('../utils/validators');

const router = express.Router();
const VALID_ROLES = ['ADMIN', 'OPERADOR', 'CONSULTA'];

/**
 * POST /api/auth/login
 * Autentica un usuario y emite un token JWT.
 */
router.post(
  '/login',
  asyncHandler((req, res) => {
    const email = requireNonEmptyString(req.body?.email, 'email').toLowerCase();
    const password = requireNonEmptyString(req.body?.password, 'password');

    const db = getDb();
    const user = db
      .prepare('SELECT id, nombre, email, password_hash, rol, activo FROM usuarios WHERE LOWER(email) = ?')
      .get(email);

    if (!user || user.activo !== 1 || !bcrypt.compareSync(password, user.password_hash)) {
      throw new ApiError(401, 'Credenciales inválidas.', 'INVALID_CREDENTIALS');
    }

    const secret = process.env.JWT_SECRET || 'clave_desarrollo_web3_pina_agro_2026_segura';
    const expiresIn = process.env.JWT_EXPIRES_IN || '8h';

    const token = jwt.sign(
      { sub: user.id, email: user.email, rol: user.rol, nombre: user.nombre },
      secret,
      { expiresIn }
    );

    res.json({
      ok: true,
      message: 'Autenticación exitosa.',
      data: {
        token,
        tokenType: 'Bearer',
        expiresIn,
        usuario: {
          id: user.id,
          nombre: user.nombre,
          email: user.email,
          rol: user.rol
        }
      }
    });
  })
);

/**
 * POST /api/auth/register
 * Solo un ADMIN autenticado puede crear nuevos usuarios con rol asignado.
 */
router.post(
  '/register',
  authenticate,
  authorize('ADMIN'),
  asyncHandler((req, res) => {
    const nombre = requireNonEmptyString(req.body?.nombre, 'nombre');
    const email = requireNonEmptyString(req.body?.email, 'email').toLowerCase();
    const password = requireNonEmptyString(req.body?.password, 'password');
    const rol = (req.body?.rol || 'CONSULTA').toUpperCase();

    if (password.length < 6) {
      throw new ApiError(400, 'La contraseña debe tener al menos 6 caracteres.', 'VALIDATION_ERROR');
    }
    if (!VALID_ROLES.includes(rol)) {
      throw new ApiError(400, `Rol inválido. Valores permitidos: ${VALID_ROLES.join(', ')}`, 'VALIDATION_ERROR');
    }

    const db = getDb();
    const existing = db.prepare('SELECT id FROM usuarios WHERE LOWER(email) = ?').get(email);
    if (existing) {
      throw new ApiError(409, 'Ya existe un usuario registrado con ese correo electrónico.', 'DUPLICATE_EMAIL');
    }

    const hash = bcrypt.hashSync(password, 10);
    const result = db
      .prepare('INSERT INTO usuarios (nombre, email, password_hash, rol, activo) VALUES (?, ?, ?, ?, 1)')
      .run(nombre, email, hash, rol);

    const created = db
      .prepare('SELECT id, nombre, email, rol, activo, fecha_registro FROM usuarios WHERE id = ?')
      .get(result.lastInsertRowid);

    res.status(201).json({
      ok: true,
      message: 'Usuario registrado correctamente.',
      data: created
    });
  })
);

/**
 * GET /api/auth/me
 * Devuelve el perfil del usuario autenticado.
 */
router.get('/me', authenticate, (req, res) => {
  res.json({
    ok: true,
    data: req.user
  });
});

/**
 * GET /api/auth/usuarios
 * Lista usuarios del sistema (solo ADMIN).
 */
router.get(
  '/usuarios',
  authenticate,
  authorize('ADMIN'),
  asyncHandler((_req, res) => {
    const db = getDb();
    const usuarios = db
      .prepare('SELECT id, nombre, email, rol, activo, fecha_registro FROM usuarios ORDER BY id ASC')
      .all();
    res.json({ ok: true, total: usuarios.length, data: usuarios });
  })
);

module.exports = router;
