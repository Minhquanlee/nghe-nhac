import { colors } from '@/theme';

import { IconButton } from './IconButton';

/** Empties the text field it stands in. */
export function ClearButton({ onPress }: { onPress: () => void }) {
  return (
    <IconButton
      name="close-circle"
      label="Xóa chữ đã gõ"
      color={colors.textSecondary}
      size={18}
      onPress={onPress}
    />
  );
}
