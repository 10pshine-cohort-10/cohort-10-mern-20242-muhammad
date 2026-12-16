declare module 'bcrypt' {
  function hash(password: string, rounds: number): Promise<string>;
  function compare(password: string, hash: string): Promise<boolean>;
  const bcrypt: { hash: typeof hash; compare: typeof compare };
  export = bcrypt;
}

declare module 'jsonwebtoken' {
  function sign(payload: object, secret: string | undefined, options: { expiresIn: string }): string;
  function verify(token: string, secret: string | undefined): object;
  const jwt: { sign: typeof sign; verify: typeof verify };
  export = jwt;
}

declare module 'sanitize-html' {
  function sanitizeHtml(input: string, options: {
    allowedTags?: string[];
    allowedAttributes?: Record<string, string[]>;
    allowedSchemes?: string[];
    disallowedTagsMode?: string;
  }): string;
  export = sanitizeHtml;
}
