export const SocketEvent = Object.freeze({
  // Client → Server
  JoinConversation: 'join_conversation',
  LeaveConversation: 'leave_conversation',
  SendMessage: 'send_message',
  TypingStart: 'typing_start',
  TypingStop: 'typing_stop',
  AddReaction: 'add_reaction',
  EditMessage: 'edit_message',
  DeleteMessage: 'delete_message',
  MarkRead: 'mark_read',

  // Server → Client
  MessageCreated: 'message_created',
  MessageDelivered: 'message_delivered',
  MessageRead: 'message_read',
  UserTyping: 'user_typing',
  UserOnline: 'user_online',
  UserOffline: 'user_offline',
  MessageReactionAdded: 'message_reaction_added',
  MessageUpdated: 'message_updated',
  MessageDeleted: 'message_deleted',
  ConversationUpdated: 'conversation_updated',

  // System
  Error: 'error',
} as const);

export type SocketEventName = (typeof SocketEvent)[keyof typeof SocketEvent];
