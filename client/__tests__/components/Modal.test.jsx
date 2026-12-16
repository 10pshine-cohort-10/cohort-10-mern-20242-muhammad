import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import Modal from '../../src/components/common/Modal';

describe('Modal keyboard dismissal', () => {
  it('dismisses on Escape when it is the active dialog', () => {
    const onClose = jest.fn();
    render(<Modal isOpen onClose={onClose} title="Parent dialog">Content</Modal>);

    fireEvent.keyDown(screen.getByRole('dialog', { name: 'Parent dialog' }), { key: 'Escape' });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('lets only the topmost dialog handle Escape', () => {
    const closeParent = jest.fn();
    const closeChild = jest.fn();
    render(
      <Modal isOpen onClose={closeParent} title="Parent dialog">
        <Modal isOpen onClose={closeChild} title="Child dialog">Nested content</Modal>
      </Modal>
    );

    const dialogs = screen.getAllByRole('dialog');
    fireEvent.keyDown(dialogs[1], { key: 'Escape' });

    expect(closeChild).toHaveBeenCalledTimes(1);
    expect(closeParent).not.toHaveBeenCalled();
  });
});
