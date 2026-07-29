function validate(schema, {
    source = 'body',
    skipContentTypes = [],
} = {}) {
    if (!schema?.validate) {
        throw new TypeError('validate(schema) requires a Joi schema.');
    }

    return function validateRequest(req, res, next) {
        const contentType = String(req.headers['content-type'] || '').toLowerCase();
        if (skipContentTypes.some(type => contentType.startsWith(type))) {
            return next();
        }

        const { error, value } = schema.validate(req[source] || {}, {
            abortEarly: true,
            convert: true,
            stripUnknown: false,
        });
        if (error) {
            return res.status(400).json({
                code: 'VALIDATION_ERROR',
                message: error.details[0].message,
            });
        }

        req[source] = value;
        return next();
    };
}

module.exports = {
    validate,
};
