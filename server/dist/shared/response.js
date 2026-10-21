"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendSuccess = sendSuccess;
exports.sendError = sendError;
function sendSuccess(res, data, message = 'Thành công', statusCode = 200) {
    const response = {
        success: true,
        message,
        data,
    };
    return res.status(statusCode).json(response);
}
function sendError(res, message = 'Đã có lỗi xảy ra', statusCode = 500, errors) {
    const response = {
        success: false,
        message,
        errors,
    };
    return res.status(statusCode).json(response);
}
