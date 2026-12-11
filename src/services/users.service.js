import { getAllUsers } from '../repositories/users.repository.js';

const formatUser = (user) => ({
  id: String(user._id),
  first_name: user.first_name,
  last_name: user.last_name,
  email: user.email,
  role: user.role
});

export const listAllUsers = async () => {
  const users = await getAllUsers();
  return users.map(formatUser);
};
