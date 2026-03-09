export interface ISocketUser {
  userId: string;
  sessionId: string;
  iat: number;
  exp: number;
}

export interface ISocketSession {
  sessionId: string;
  userId: string;
  createdAt: Date;
  expiresAt: Date;
  isValid: boolean;
}

declare module 'socket.io' {
  interface Socket {
    user: ISocketUser;
    token: string;
    session: ISocketSession;
  }
}
