/// <reference types="vite/client" />
declare module 'jalaali-js' {
  const j: {
    toJalaali: (gy: number, gm: number, gd: number) => { jy: number; jm: number; jd: number };
    toGregorian: (jy: number, jm: number, jd: number) => { gy: number; gm: number; gd: number };
  };
  export default j;
}
