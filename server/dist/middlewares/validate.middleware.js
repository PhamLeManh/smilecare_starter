"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateRequest = void 0;
const zod_1 = require("zod");
const response_1 = require("../shared/response");
const validateRequest = (schema) => {
    return async (req, res, next) => {
        try {
            req.body = await schema.parseAsync(req.body);
            return next();
        }
        catch (error) {
            if (error instanceof zod_1.ZodError) {
                const errorMessages = error.errors.map((err) => ({
                    field: err.path.join('.'),
                    message: err.message,
                }));
                return (0, response_1.sendError)(res, 'Dữ liệu không hợp lệ', 400, errorMessages);
            }
            return (0, response_1.sendError)(res, 'Lỗi kiểm tra dữ liệu đầu vào', 400);
        }
    };
};
exports.validateRequest = validateRequest;
