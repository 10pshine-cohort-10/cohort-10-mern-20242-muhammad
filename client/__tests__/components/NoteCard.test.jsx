import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import NoteCard from '../../src/components/notes/NoteCard';

/** @typedef {import('../../src/services/notesService').NoteItem} NoteItem */

describe('NoteCard Component', () => {
  /** @type {NoteItem} */
  const mockNote = {
    id: 1,
    title: 'Meeting Notes',
    content: '<p>Discussing the project roadmap and deadlines.</p>',
    category: 'Work',
    tags: 'roadmap, q4',
    is_pinned: 0,
    is_favorite: 0,
    revision: 1,
    created_at: '2026-11-13T10:00:00Z',
    updated_at: '2026-11-13T10:00:00Z'
  };

  /**
   * @param {React.ReactElement} ui
   * @returns {ReturnType<typeof render>}
   */
  const renderWithRouter = (ui) => render(<MemoryRouter>{ui}</MemoryRouter>);

  it('renders note title, truncated text, category badge, and tags', () => {
    renderWithRouter(<NoteCard note={mockNote} />);
    expect(screen.getByText('Meeting Notes')).toBeInTheDocument();
    expect(screen.getByText(/Discussing the project roadmap/i)).toBeInTheDocument();
    expect(screen.getByText('Work')).toBeInTheDocument();
    expect(screen.getByText('#roadmap')).toBeInTheDocument();
    expect(screen.getByText('#q4')).toBeInTheDocument();
  });

  it('indicates pin status visually when pinned', () => {
    /** @type {NoteItem} */
    const pinnedNote = { ...mockNote, is_pinned: 1 };
    renderWithRouter(<NoteCard note={pinnedNote} />);
    const pinBtn = screen.getByLabelText(/Unpin note/i);
    expect(pinBtn).toBeInTheDocument();
  });

  it('calls onPin handler when pin button is clicked', () => {
    /** @type {jest.Mock<void, [number, boolean, number]>} */
    const handlePin = jest.fn();
    renderWithRouter(<NoteCard note={mockNote} onPin={handlePin} canMutateFlags />);
    const pinBtn = screen.getByLabelText(/Pin note/i);
    fireEvent.click(pinBtn);
    expect(handlePin).toHaveBeenCalledTimes(1);
    expect(handlePin).toHaveBeenCalledWith(1, false, 1);
  });

  it('calls onFavorite handler when favorite button is clicked', () => {
    /** @type {jest.Mock<void, [number, boolean, number]>} */
    const handleFavorite = jest.fn();
    renderWithRouter(<NoteCard note={mockNote} onFavorite={handleFavorite} canMutateFlags />);
    const favBtn = screen.getByLabelText(/Favorite note/i);
    fireEvent.click(favBtn);
    expect(handleFavorite).toHaveBeenCalledTimes(1);
    expect(handleFavorite).toHaveBeenCalledWith(1, false, 1);
  });

  it('calls onDelete handler when delete button is clicked', () => {
    /** @type {jest.Mock<void, [number]>} */
    const handleDelete = jest.fn();
    renderWithRouter(<NoteCard note={mockNote} onDelete={handleDelete} />);
    const deleteBtn = screen.getByLabelText(/Delete note/i);
    fireEvent.click(deleteBtn);
    expect(handleDelete).toHaveBeenCalledTimes(1);
    expect(handleDelete).toHaveBeenCalledWith(1);
  });

  it('calls onClick handler when card body is clicked', () => {
    /** @type {jest.Mock<void, [NoteItem]>} */
    const handleClick = jest.fn();
    renderWithRouter(<NoteCard note={mockNote} onClick={handleClick} />);
    const cardBody = screen.getByText(/Discussing the project roadmap/i);
    fireEvent.click(cardBody);
    expect(handleClick).toHaveBeenCalledTimes(1);
  });
});
