export default {
  test: {
    fileParallelism: false,
    testTimeout: 20000,
    hookTimeout: 20000,
    env: { LOGIN_RATE_LIMIT: '1000' },
  },
};
