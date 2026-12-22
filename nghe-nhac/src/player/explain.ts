import { showError } from '@/utils/showError';

/**
 * Runs a command that starts music and tells the user when it cannot. Resolves to true when the
 * music of this command is on.
 */
export async function withExplanation(command: Promise<boolean>): Promise<boolean> {
  try {
    return await command;
  } catch (error) {
    showError('Chưa phát được', error);
    return false;
  }
}
