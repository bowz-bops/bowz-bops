import * as Yup from 'yup';

export const AddStuffSchema = Yup.object({
  name: Yup.string().required(),
  quantity: Yup.number().positive().required(),
  condition: Yup.string().oneOf(['excellent', 'good', 'fair', 'poor']).required(),
  owner: Yup.string().required(),
});

export const EditStuffSchema = Yup.object({
  id: Yup.number().required(),
  name: Yup.string().required(),
  quantity: Yup.number().positive().required(),
  condition: Yup.string().oneOf(['excellent', 'good', 'fair', 'poor']).required(),
  owner: Yup.string().required(),
});

export const RegistrationSchema = Yup.object({
  email: Yup.string().trim().lowercase().email('Email is invalid').max(254).required('Email is required'),
  displayName: Yup.string().trim().max(40, 'Display name must not exceed 40 characters').required('Display name is required'),
  username: Yup.string().trim().matches(/^[a-zA-Z0-9_]+$/, 'Username can contain only letters, numbers and underscores').max(30, 'Username must not exceed 30 characters').required('Username is required'),
  password: Yup.string().min(6, 'Password must be at least 6 characters').max(40, 'Password must not exceed 40 characters').required('Password is required'),
  confirmPassword: Yup.string().required('Confirm Password is required').oneOf([Yup.ref('password')], 'Confirm Password does not match'),
});

export type RegistrationInput = Yup.InferType<typeof RegistrationSchema>;
