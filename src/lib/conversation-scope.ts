export interface EmployeeThreadScope {
  threadId: string;
  resourceId: string;
  conversationId: string;
}

export function getEmployeeThreadScope(
  employeeId: string,
): EmployeeThreadScope {
  return {
    threadId: `nexo-assist-chat-${employeeId}`,
    resourceId: employeeId,
    conversationId: `conv-${employeeId.replace(/^emp-/, "")}`,
  };
}
