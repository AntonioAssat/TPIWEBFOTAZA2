import Coleccion from "../models/Coleccion.js";
import Publicacion from "../models/Publicacion.js";
import Imagen from "../models/Imagen.js";
import User from "../models/User.js";
import Comentario from "../models/Comentario.js";
import Valoracion from "../models/Valoracion.js";
import Tag from "../models/Tag.js";

// Mostrar colecciones del usuario
export const showColecciones = async (req, res) => {

    const usuarioId = req.session.usuario.id;

    try {

        const colecciones = await Coleccion.findAll({

                where: {
                    usuario_id: usuarioId
                },

                include: [
                    {
                        model: Publicacion,

                        include: [Imagen]
                    }
                ],

                
            });

        res.render("pages/colecciones",{
                colecciones,
                usuario:req.session.usuario
            }
        );

    } catch (error) {

        console.error(error);

        res.status(500).render("pages/error",{
            codigo: "500",
            mensaje:"Error al cargar colecciones",
            descripcion:"Intentá nuevamente más tarde."
        });
    }
};

// Crear conexion entre publicacion y coleccion

export const crearColeccion = async (req, res) => {
    const { nombre } = req.body;
    const usuarioId =req.session.usuario.id;

    try {

        await Coleccion.create({
            nombre,
            usuario_id: usuarioId
        });

        res.redirect("/colecciones");

    } catch (error) {

        console.error(error);

        res.status(500).render("pages/error",{
            codigo: "500",
            mensaje:"Error al crear coleccion",
            descripcion:"Intentá nuevamente más tarde."
        });
    }
};

// Guardar publicación en colección

export const guardarPublicacion = async (req, res) => {

    const { coleccion_id } = req.body;

    const publicacionId =req.params.id;

    const usuarioId =req.session.usuario.id;

    try {

        // Buscar la colección con sus publicaciones para validar propietario y evitar duplicados

        const coleccion =await Coleccion.findByPk(
                coleccion_id,
                {
                    include: [Publicacion]
                }
            );

        if (!coleccion) {

            return res.send("Colección no encontrada");
        }

        // validar el usuario propietario de la colección
 
        if (coleccion.usuario_id != usuarioId) {

            return res.send("No autorizado");
        }

  
        // Evitar agregar la misma publicación varias veces a la misma colección
  
        const yaExiste = coleccion.Publicacions.some( p => p.id == publicacionId);

        if (yaExiste) {

            return res.redirect("/publicaciones");
        }

        // Agregar la publicación a la colección
      
        const publicacion =await Publicacion.findByPk(publicacionId);

        await coleccion.addPublicacion(publicacion);

        res.redirect("/publicaciones");

    } catch (error) {

        console.error(error);

        res.status(500).render("pages/error",{
            codigo: "500",
            mensaje:"Error al guardar publicacion",
            descripcion:"Intentá nuevamente más tarde."
        });
    }
};

// Ver coleccion

// Ver colección
export const showColeccion = async (req, res) => {

    const coleccionId = req.params.id;
    const usuarioId = req.session.usuario.id;

    try {

        const coleccion = await Coleccion.findByPk(
            coleccionId,
            {
                include: [
                    {
                        model: Publicacion,

                        include: [

                            {
                                model: User,
                                attributes: [
                                    "id",
                                    "username",
                                    "avatar"
                                ]
                            },

                            {
                                model: Imagen,

                                include: [

                                    {
                                        model: Comentario,

                                        include: [
                                            User
                                        ]
                                    },

                                    {
                                        model: Valoracion
                                    }
                                ]
                            },

                            {
                                model: Tag
                            }
                        ]
                    }
                ]
            }
        );

        // Verificar que exista la colección
        if (!coleccion) {

            return res.send("Colección no encontrada");
        }

        // Verificar que la colección pertenezca al usuario
        if (coleccion.usuario_id != usuarioId) {

            return res.send("No autorizado");
        }

        // =========================================
        // PREPARAR DATOS PARA POSTS.PUG
        // =========================================

        coleccion.Publicacions.forEach(pub => {

            pub.Imagens.forEach(img => {

                // PROMEDIO DE VALORACIONES
                if (
                    img.Valoracions &&
                    img.Valoracions.length > 0
                ) {

                    const suma =
                        img.Valoracions.reduce(
                            (acc, v) =>
                                acc + v.valor,
                            0
                        );

                    img.promedio =
                        (
                            suma /
                            img.Valoracions.length
                        ).toFixed(1);

                } else {

                    img.promedio = 0;
                }

                // Indicar si tiene valoraciones
                img.tieneValoraciones =
                    img.Valoracions &&
                    img.Valoracions.length > 0;

                // Indicar si tiene comentarios
                img.tieneComentarios =
                    img.Comentarios &&
                    img.Comentarios.length > 0;

                // Indicar si está en revisión
                img.estaEnRevision =
                    img.estado == "en_revision";

                // Indicar si tiene copyright
                img.esCopyright =
                    img.licencia == "copyright";

                // Verificar si el usuario logueado es el autor
                img.esAutor =
                    req.session.usuario &&
                    pub.User &&
                    req.session.usuario.id ==
                    pub.User.id;

                // Permitir cerrar comentarios al autor
                img.puedeCerrarComentarios =
                    img.esAutor &&
                    !img.comentarios_cerrados;

                // Permitir abrir comentarios al autor
                img.puedeAbrirComentarios =
                    img.esAutor &&
                    img.comentarios_cerrados;

                // Saber si hay usuario logueado
                img.usuarioLogueado =
                    !!req.session.usuario;

                // Puede denunciar si está logueado
                // y NO es el autor
                img.puedeDenunciarImagen =
                    img.usuarioLogueado &&
                    !img.esAutor;

                // Puede valorar si está logueado
                // y NO es el autor
                img.puedeValorar =
                    req.session.usuario &&
                    req.session.usuario.id !==
                    pub.usuario_id;

                // Puede comentar si los comentarios
                // están abiertos
                img.puedeComentar =
                    !img.comentarios_cerrados;

                // =========================================
                // PREPARAR PERMISOS DE LOS COMENTARIOS
                // =========================================

                if (img.Comentarios) {

                    img.Comentarios.forEach(c => {

                        c.puedeDenunciar =
                            req.session.usuario &&
                            req.session.usuario.id !==
                            c.usuario_id;
                    });
                }
            });
        });

        // Solo mostrar publicaciones que tengan imágenes
        const publicacionesFiltradas =
            coleccion.Publicacions.filter(
                pub =>
                    pub.Imagens &&
                    pub.Imagens.length > 0
            );

        // =========================================
        // COLECCIONES DEL USUARIO LOGUEADO
        // =========================================

        const colecciones =
            await Coleccion.findAll({
                where: {
                    usuario_id: usuarioId
                }
            });

        // =========================================
        // MOSTRAR COLECCIÓN
        // =========================================

        res.render("pages/posts", {

            publicaciones:
                publicacionesFiltradas,

            usuario:
                req.session.usuario,

            colecciones,

            mensaje:
                `Colección: ${coleccion.nombre}`
        });

    } catch (error) {

        console.error(error);

        res.status(500).render("pages/error", {

            codigo: "500",

            mensaje:
                "Error al cargar coleccion",

            descripcion:
                "Intentá nuevamente más tarde."
        });
    }
};