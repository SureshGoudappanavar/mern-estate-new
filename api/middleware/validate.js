/**
 * Zod validation middleware factory.
 * Usage: router.post('/route', validate(mySchema), controller)
 */
export const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const fieldErrors = result.error.flatten().fieldErrors;
    const firstMessage = Object.values(fieldErrors).flat().find(Boolean);
    return res.status(400).json({
      success: false,
      message: firstMessage || 'Validation error',
      errors: fieldErrors,
    });
  }
  req.body = result.data; // replace with sanitized/coerced data
  next();
};
