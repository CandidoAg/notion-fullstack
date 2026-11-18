import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import AuthForm from '@/components/auth/AuthForm';

describe('AuthForm Component', () => {
  it('should render authentication form elements', () => {
    render(<AuthForm />);
    // Comprobamos que existan elementos clave del formulario de acceso
    const emailInput = screen.getByPlaceholderText(/email/i);
    expect(emailInput).toBeDefined();
  });
});
