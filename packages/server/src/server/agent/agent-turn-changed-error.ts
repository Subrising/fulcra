/** The original turn ended before the provider accepted any input. */
export class AgentTurnChangedError extends Error {
  readonly code = "AGENT_TURN_CHANGED";
  constructor() {
    super("Active turn changed before steering could be delivered");
  }
}
