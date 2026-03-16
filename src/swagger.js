// src/swagger.js
import swaggerJsdoc from "swagger-jsdoc";
import swaggerUi from "swagger-ui-express";

const options = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "Offline-first CRM API",
      version: "1.0.0",
      description: "API documentation for the CRM project",
    },
    servers: [
      {
        url: "http://localhost:5004", // Replace with your config.PORT if needed
      },
    ],
  },
  apis: ["./src/routes/*.js"], // Path to your route files
  components: {
  securitySchemes: {
    bearerAuth: {
      type: "http",
      scheme: "bearer",
      bearerFormat: "JWT"
    }
  }
}

};

const specs = swaggerJsdoc(options);

export { swaggerUi, specs };
