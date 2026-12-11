import { listAllUsers } from '../services/users.service.js';

export const getUsers = async (req, res) => {
  try {
    const users = await listAllUsers();
    return res.status(200).json({
      status: 'success',
      payload: users
    });
  } catch (error) {
    const statusCode = error.status || 500;
    return res.status(statusCode).json({
      status: 'error',
      message: error.message || 'Error interno del servidor'
    });
  }
};
