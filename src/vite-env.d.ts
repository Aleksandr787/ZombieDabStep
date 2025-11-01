/// <reference types="vite/client" />

declare module '*.png?url' {
  const content: string;
  export default content;
}

declare module '*.jpg?url' {
  const content: string;
  export default content;
}

declare module '*.svg?url' {
  const content: string;
  export default content;
}

