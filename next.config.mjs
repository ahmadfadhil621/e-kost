/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    // Next 16.5 type-checks every file in the tsconfig, including tests.
    // This config leaves out only *.test.* and *.spec.* files.
    tsconfigPath: "tsconfig.build.json",
  },
};

export default nextConfig;
