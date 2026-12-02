/** `users` collection - one document per Firebase Authentication user, keyed by uid. Holds the role. */
import { createRepository } from './baseRepository.js';

export const userRepository = createRepository('users');
