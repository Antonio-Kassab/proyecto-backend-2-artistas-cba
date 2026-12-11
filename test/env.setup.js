// Variables mínimas para que los tests corran sin depender de un archivo .env
process.env.NODE_ENV ??= 'test';
process.env.JWT_SECRET ??= 'secreto_de_test_no_sensible';
process.env.JWT_EXPIRES_IN ??= '1h';
