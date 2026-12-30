import { useContext } from 'react';
import { TerminalContext } from '../state/TerminalContext';
import { terminalService } from '../services/terminalService';

export function useTerminal() {
  const { isTerminalOpen, setIsTerminalOpen } = useContext(TerminalContext);
  const toggleTerminal = () => setIsTerminalOpen(open => !open);
  return { isTerminalOpen, setIsTerminalOpen, toggleTerminal, terminalService };
}
